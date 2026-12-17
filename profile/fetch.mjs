import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'profile', 'config.json');
const DATA_DIR = path.join(ROOT_DIR, 'profile', 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_QUERY = `
query ($login: String!, $cursor: String) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 100
      after: $cursor
      ownerAffiliations: OWNER
      privacy: PUBLIC
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        isFork
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4
};

/**
 * Compute longest and current contribution streaks from chronologically ordered days.
 */
function computeStreaks(days) {
  let longestCount = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestDates = [];

  let runCount = 0;
  let runStart = null;
  let runDates = [];

  for (const day of days) {
    if (day.count > 0) {
      if (runCount === 0) {
        runStart = day.date;
      }
      runCount += 1;
      runDates.push(day.date);
      if (runCount >= longestCount) {
        longestCount = runCount;
        longestStart = runStart;
        longestEnd = day.date;
        longestDates = [...runDates];
      }
    } else {
      runCount = 0;
      runStart = null;
      runDates = [];
    }
  }

  let currentCount = 0;
  let currentStart = null;
  let currentEnd = null;

  if (days.length > 0) {
    let idx = days.length - 1;
    if (days[idx].count === 0 && idx > 0 && days[idx - 1].count > 0) {
      idx -= 1;
    }
    if (days[idx].count > 0) {
      currentEnd = days[idx].date;
      while (idx >= 0 && days[idx].count > 0) {
        currentStart = days[idx].date;
        currentCount += 1;
        idx -= 1;
      }
    }
  }

  return {
    current: {
      count: currentCount,
      start: currentStart,
      end: currentEnd
    },
    longest: {
      count: longestCount,
      start: longestStart,
      end: longestEnd,
      dates: longestDates
    }
  };
}

async function fetchGraphQL(token, login, cursor = null) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'malakelmalahi-profile-cards'
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login, cursor }
    })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${text}`);
  }

  const json = await res.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data.user;
}

async function main() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN provided; skipping fetch (render will use existing data or sample data).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const username = config.username || process.env.GITHUB_REPOSITORY_OWNER;
  if (!username) {
    throw new Error('Missing "username" in profile/config.json.');
  }

  let cursor = null;
  let userSnapshot = null;
  const allRepos = [];

  do {
    const user = await fetchGraphQL(token, username, cursor);
    if (!user) {
      throw new Error(`GitHub user "${username}" not found.`);
    }
    if (!userSnapshot) {
      userSnapshot = user;
    }
    allRepos.push(...(user.repositories?.nodes || []));
    const pageInfo = user.repositories?.pageInfo;
    cursor = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);

  const contrib = userSnapshot.contributionsCollection;
  const weeks = (contrib.contributionCalendar.weeks || []).map((week) =>
    week.contributionDays.map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: LEVEL_MAP[day.contributionLevel] ?? 0
    }))
  );
  const flatDays = weeks.flat();

  let totalStars = 0;
  const languageTotals = new Map();

  for (const repo of allRepos) {
    totalStars += repo.stargazerCount || 0;
    if (repo.isFork) continue;
    for (const edge of repo.languages?.edges || []) {
      const langName = edge.node?.name;
      if (!langName) continue;
      const prev = languageTotals.get(langName) || { name: langName, bytes: 0, color: edge.node.color };
      prev.bytes += edge.size || 0;
      languageTotals.set(langName, prev);
    }
  }

  const totalLangBytes = Array.from(languageTotals.values()).reduce((sum, item) => sum + item.bytes, 0);
  const languages = Array.from(languageTotals.values())
    .sort((a, b) => b.bytes - a.bytes)
    .map((item) => ({
      name: item.name,
      bytes: item.bytes,
      color: item.color,
      percent: totalLangBytes > 0 ? (item.bytes / totalLangBytes) * 100 : 0
    }));

  const streaks = computeStreaks(flatDays);

  const payload = {
    fetchedAt: new Date().toISOString(),
    username,
    followers: userSnapshot.followers?.totalCount ?? 0,
    stats: {
      commits: contrib.totalCommitContributions ?? 0,
      prs: contrib.totalPullRequestContributions ?? 0,
      issues: contrib.totalIssueContributions ?? 0,
      stars: totalStars,
      repos: userSnapshot.repositories?.totalCount ?? allRepos.length
    },
    totalContributions: contrib.contributionCalendar.totalContributions ?? 0,
    streaks,
    weeks,
    languages
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`Fetched GitHub stats for ${username} -> ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
