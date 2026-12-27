export function readWorkerEnv(): Partial<CloudflareEnv> | undefined {
  try {
    const mod = (globalThis as { __cloudflareEnv?: Partial<CloudflareEnv> }).__cloudflareEnv;
    if (mod) return mod;
  } catch {
    // ignore outside workerd
  }
  return undefined;
}

export function setActiveWorkerEnv(workerEnv: CloudflareEnv) {
  (globalThis as { __cloudflareEnv?: Partial<CloudflareEnv> }).__cloudflareEnv = workerEnv;
}
