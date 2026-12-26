/** Whether `p` is `dir` itself or stands under it. */
export const under = (p: string, dir: string) => p === dir || p.startsWith(`${dir}/`);
