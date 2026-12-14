// Every AI lookup fails while the Anthropic account has no credits, so the
// routes say that instead of "try again in a few minutes".
const OUT_OF_CREDITS_MESSAGE = 'AI lookups are paused because the Anthropic account is out of credits. Add credits under Billing in the Claude Console to resume.';

const isOutOfCredits = (error) => error?.status === 402 || /credit balance is too low/i.test(error?.message || '');

module.exports = { OUT_OF_CREDITS_MESSAGE, isOutOfCredits };
