// Runs `fn` over `items`, `n` at a time (each job is its own Blender process). Two at once is what a
// Mac GPU holds comfortably; a job that fails is tried again once.
export async function pool(items, fn, n = Number(process.env.YF_JOBS) || 2) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        try {
          await fn(items[i], i);
        } catch (e) {
          console.warn('retrying', items[i], String(e.message).split('\n')[0]);
          await fn(items[i], i);
        }
      }
    }),
  );
}
