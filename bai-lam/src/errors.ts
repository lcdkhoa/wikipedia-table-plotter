/**
 * An expected failure caused by the input (bad URL, page without tables, ...).
 * The CLI prints its message without a stack trace; any other error is a bug.
 */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserError';
  }
}
