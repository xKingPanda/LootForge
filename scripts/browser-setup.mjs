import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function present(file) {
  try {
    const entry = statSync(file);
    return entry.isFile() && entry.size > 0;
  } catch {
    return false;
  }
}

// Presence is only a preflight. The companion still has to claim a transfer.
export function browserSetup(runtime, env = process.env) {
  const companion = join(runtime, '..', 'Mobalytics');
  const missing = (reason) => ({ status: { available: false, reason } });
  try {
    const manifest = JSON.parse(
      readFileSync(join(companion, 'manifest.json'), 'utf8'),
    );
    const scripts = manifest.content_scripts.flatMap((entry) => entry.js);
    if (
      manifest.manifest_version !== 3 ||
      manifest.background?.service_worker !== 'worker.js' ||
      !scripts.includes('editor.js') ||
      !scripts.includes('guide.js') ||
      !['worker.js', 'editor.js', 'guide.js'].every((name) =>
        present(join(companion, name)),
      )
    )
      return missing('missing-companion');
  } catch {
    return missing('missing-companion');
  }
  const local = env.LOCALAPPDATA;
  if (!local || !env.SystemRoot) return missing('unavailable');
  const brave = [env.ProgramFiles, env['ProgramFiles(x86)'], local]
    .filter(Boolean)
    .map((dir) =>
      join(dir, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    )
    .find(present);
  if (!brave) return missing('missing-brave');
  return {
    status: { available: true, reason: 'ready' },
    brave,
    companion,
    local,
  };
}

export function waitForTransfer(
  transfers,
  id,
  job,
  browser,
  socket,
  delay = 16000,
) {
  return new Promise((resolve) => {
    const fail = (error, status) =>
      finish(Response.json({ error }, { status }));
    const cancel = () => fail('Cancelled', 409);
    const failed = () =>
      fail(
        'Could not open the browser helper. Try saved HTML or an example.',
        503,
      );
    const exited = (code) => {
      // The launcher exits successfully before the extension connects.
      if (code !== 0 && !job.claimed) failed();
    };
    const finish = (result) => {
      if (!transfers.delete(id)) return;
      socket.off('close', cancel);
      browser.off('error', failed);
      browser.off('exit', exited);
      clearTimeout(job.timer);
      resolve(result);
    };
    job.finish = finish;
    job.timer = setTimeout(
      () =>
        fail(
          'Brave did not connect. Close the helper and retry, or open saved HTML.',
          503,
        ),
      delay,
    );
    transfers.set(id, job);
    browser.once('error', failed);
    browser.once('exit', exited);
    socket.once('close', cancel);
    if (socket.destroyed) cancel();
  });
}
