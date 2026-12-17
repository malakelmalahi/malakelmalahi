/**
 * Deterministic sample GitHub dataset used only when profile/data/github.json is absent.
 * Cards rendered from this dataset display a "Sample data" label per the spec.
 */
export function buildSampleData(username) {
  const weeks = [];
  const totalWeeks = 53;
  const start = new Date('2025-12-14T00:00:00Z');
  let seed = 42;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  let totalContributions = 0;
  const longestDates = [];

  for (let w = 0; w < totalWeeks; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const dateObj = new Date(start);
      dateObj.setUTCDate(start.getUTCDate() + w * 7 + d);
      const iso = dateObj.toISOString().slice(0, 10);

      // Deterministic streak showcase around weeks 22..24
      const inShowcaseStreak = w >= 22 && w <= 24 && !(w === 22 && d < 2) && !(w === 24 && d > 4);
      let count = 0;
      let level = 0;
      if (inShowcaseStreak) {
        count = 3 + Math.floor(nextRand() * 6);
        level = count >= 7 ? 4 : 3;
        longestDates.push(iso);
      } else {
        const r = nextRand();
        if (r > 0.58) {
          level = r > 0.92 ? 4 : r > 0.82 ? 3 : r > 0.7 ? 2 : 1;
          count = level * 2;
        }
      }
      totalContributions += count;
      days.push({ date: iso, count, level });
    }
    weeks.push(days);
  }

  return {
    isSample: true,
    username,
    followers: 12,
    stats: {
      commits: 148,
      prs: 42,
      issues: 9,
      stars: 16,
      repos: 18
    },
    totalContributions,
    streaks: {
      current: {
        count: 5,
        start: '2026-12-10',
        end: '2026-12-14'
      },
      longest: {
        count: longestDates.length,
        start: longestDates[0],
        end: longestDates[longestDates.length - 1],
        dates: longestDates
      }
    },
    weeks,
    languages: [
      { name: 'TypeScript', percent: 48, bytes: 48000 },
      { name: 'JavaScript', percent: 24, bytes: 24000 },
      { name: 'CSS', percent: 14, bytes: 14000 },
      { name: 'HTML', percent: 9, bytes: 9000 },
      { name: 'PHP', percent: 5, bytes: 5000 }
    ]
  };
}
