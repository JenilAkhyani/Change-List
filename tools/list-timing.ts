type Options = {
  users: number[];
  runs: number;
  warmup: number;
  base: string;
};

type Me = {
  id: number;
  name: string;
  memberships: Array<{ team_name: string; role: string }>;
};

function parseArgs(argv: string[]): Options {
  const options: Options = { users: [], runs: 30, warmup: 3, base: 'http://localhost:3001' };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = argv[i + 1];
    if (value === undefined) throw new Error(`Missing value for ${flag}`);
    if (flag === '--user') options.users.push(Number(value));
    else if (flag === '--runs') options.runs = Number(value);
    else if (flag === '--warmup') options.warmup = Number(value);
    else if (flag === '--base') options.base = value.replace(/\/$/, '');
    else throw new Error(`Unknown option ${flag}`);
    i++;
  }
  if (options.users.length === 0) throw new Error('Pass at least one --user <id>');
  return options;
}

function percentile(sorted: number[], p: number): number {
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1];
}

async function fetchList(base: string, userId: number): Promise<number> {
  const res = await fetch(`${base}/api/requests`, { headers: { 'X-User-Id': String(userId) } });
  if (!res.ok) throw new Error(`GET /api/requests returned ${res.status}`);
  const rows = (await res.json()) as unknown[];
  return rows.length;
}

async function fetchMe(base: string, userId: number): Promise<Me> {
  const res = await fetch(`${base}/api/me`, { headers: { 'X-User-Id': String(userId) } });
  if (!res.ok) throw new Error(`GET /api/me for user ${userId} returned ${res.status}`);
  return (await res.json()) as Me;
}

function pad(value: string | number, width: number): string {
  return String(value).padEnd(width);
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log(`GET ${options.base}/api/requests  runs=${options.runs} warmup=${options.warmup}`);
  console.log(
    [pad('user', 6), pad('name', 20), pad('roles', 52), pad('rows', 7), pad('min', 9), pad('p50', 9), pad('p95', 9), 'max'].join(''),
  );

  for (const userId of options.users) {
    const me = await fetchMe(options.base, userId);
    for (let i = 0; i < options.warmup; i++) await fetchList(options.base, userId);

    const times: number[] = [];
    let rowCount = 0;
    for (let i = 0; i < options.runs; i++) {
      const start = performance.now();
      rowCount = await fetchList(options.base, userId);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);

    const roles = me.memberships.map((m) => `${m.role} (${m.team_name})`).join(', ');
    const ms = (n: number) => `${n.toFixed(1)}`;
    console.log(
      [
        pad(me.id, 6),
        pad(me.name, 20),
        pad(roles, 52),
        pad(rowCount, 7),
        pad(ms(times[0]), 9),
        pad(ms(percentile(times, 50)), 9),
        pad(ms(percentile(times, 95)), 9),
        ms(times[times.length - 1]),
      ].join(''),
    );
  }
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exit(1);
});
