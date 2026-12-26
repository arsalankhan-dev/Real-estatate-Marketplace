import { hashAdminPassword } from "../src/lib/auth/admin-password";

async function readHiddenPassword(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error("Run this command in an interactive terminal.");
  }

  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();

  return new Promise((resolve, reject) => {
    let password = "";

    const finish = (error?: Error) => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("data", onData);
      process.stdout.write("\n");
      if (error) {
        reject(error);
      } else {
        resolve(password);
      }
    };

    const onData = (chunk: Buffer) => {
      const input = chunk.toString("utf8");
      if (input === "\u0003") {
        finish(new Error("Password setup cancelled."));
        return;
      }
      if (input === "\r" || input === "\n") {
        finish();
        return;
      }
      if (input === "\u007f" || input === "\b") {
        password = Array.from(password).slice(0, -1).join("");
        return;
      }
      if (!/[\u0000-\u001f\u007f]/.test(input)) {
        password += input;
      }
    };

    process.stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  const first = await readHiddenPassword("New admin password: ");
  const second = await readHiddenPassword("Confirm admin password: ");
  if (first !== second) {
    throw new Error("Passwords do not match.");
  }

  const hash = await hashAdminPassword(first);
  process.stdout.write(
    `Set this environment variable in .env.local or your deployment settings:\nADMIN_PASSWORD_HASH=${hash}\n`,
  );
}

main().catch((error: unknown) => {
  process.stderr.write(
    `${error instanceof Error ? error.message : "Password setup failed."}\n`,
  );
  process.exitCode = 1;
});
