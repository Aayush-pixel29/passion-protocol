import { CliExit, main } from "cf";

process.argv = [
  process.argv[0],
  process.argv[1],
  "deploy",
  "--prebuilt",
  "--mode",
  "production",
  "--force",
  "--quiet",
];

try {
  await main();
  process.exit(0);
} catch (err) {
  if (err instanceof CliExit) {
    process.exit(err.code);
  }
  process.exit(1);
}
