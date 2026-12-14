/** No answer came back at all: a weak network, or a server too busy to pick up. */
export class UnreachableError extends Error {
  constructor() {
    super('We could not reach DoLearnn. Check your network and try again.');
    this.name = 'UnreachableError';
  }
}

/** fetch, with a message people can read in place of "Failed to fetch". */
export async function reach(url: string, options?: RequestInit) {
  try {
    return await fetch(url, options);
  } catch (error) {
    // Browsers report every network failure as a TypeError. Anything else, such
    // as our own time limit running out, is passed on as it is.
    throw error instanceof TypeError ? new UnreachableError() : error;
  }
}
