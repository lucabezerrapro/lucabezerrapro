// Reads public profile data from the GitHub GraphQL API.
// In GitHub Actions the built-in GITHUB_TOKEN is enough (no personal token needed).
const ENDPOINT = 'https://api.github.com/graphql';
const LEVELS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

async function gql(token, query, variables = {}) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-readme-builder' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${json.message || res.statusText}`);
  return json; // may contain partial data + errors (e.g. a featured repo that does not exist)
}

const splitRepo = (repo, login) => (repo.includes('/') ? repo.split('/') : [login, repo]);

export async function fetchGitHubData({ token, login, projects = [], countPrivate = true }) {
  const base = await gql(token, `query($login: String!) {
    user(login: $login) {
      login name createdAt
      followers { totalCount }
      following { totalCount }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date weekday contributionCount contributionLevel } }
        }
      }
    }
  }`, { login });
  const user = base.data?.user;
  if (!user) throw new Error(base.errors?.[0]?.message || `Usuário "${login}" não encontrado no GitHub`);

  // Public repositories owned by the user (stars and forks exclude forked repos).
  let stars = 0, forks = 0, repos = 0, after = null;
  do {
    const r = await gql(token, `query($login: String!, $after: String) {
      user(login: $login) {
        repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100, after: $after) {
          totalCount
          pageInfo { hasNextPage endCursor }
          nodes { isFork stargazerCount forkCount }
        }
      }
    }`, { login, after });
    const page = r.data?.user?.repositories;
    if (!page) throw new Error(r.errors?.[0]?.message || 'Falha ao ler os repositórios');
    repos = page.totalCount;
    for (const n of page.nodes) if (!n.isFork) { stars += n.stargazerCount; forks += n.forkCount; }
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);

  // All-time commits: one contributions window per year since the account was created.
  const now = new Date();
  const firstYear = new Date(user.createdAt).getUTCFullYear();
  const windows = [];
  for (let y = firstYear; y <= now.getUTCFullYear(); y++) {
    const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    windows.push(`y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${to}") { totalCommitContributions restrictedContributionsCount }`);
  }
  const yearly = await gql(token, `query($login: String!) { user(login: $login) { ${windows.join('\n')} } }`, { login });
  let commits = 0;
  for (const c of Object.values(yearly.data?.user || {})) {
    commits += c.totalCommitContributions + (countPrivate ? c.restrictedContributionsCount : 0);
  }

  // Featured projects: stars + website ("homepage") of each repo.
  const projectData = {};
  if (projects.length) {
    const fields = projects.map((p, i) => {
      const [owner, name] = splitRepo(p.repo, login);
      return `p${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { stargazerCount homepageUrl }`;
    });
    const pr = await gql(token, `query { ${fields.join('\n')} }`);
    projects.forEach((p, i) => {
      const repo = pr.data?.[`p${i}`];
      projectData[p.repo] = repo ? { stars: repo.stargazerCount, homepage: repo.homepageUrl || '' } : null;
      if (!repo) console.warn(`::warning::Repositório "${p.repo}" não encontrado — confira "projects" no profile.config.json`);
    });
  }

  const cal = user.contributionsCollection.contributionCalendar;
  return {
    login: user.login,
    name: user.name || '',
    stars,
    forks,
    repos,
    followers: user.followers.totalCount,
    following: user.following.totalCount,
    commits,
    contributionsLastYear: cal.totalContributions,
    calendar: cal.weeks.map((w) => w.contributionDays.map((d) => ({
      date: d.date,
      weekday: d.weekday,
      count: d.contributionCount,
      level: LEVELS[d.contributionLevel] ?? 0,
    }))),
    projects: projectData,
  };
}
