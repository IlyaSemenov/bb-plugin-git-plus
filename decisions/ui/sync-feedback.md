# Showing sync results

## Chosen design

When Fetch, Pull, or Push succeeds, a checkmark replaces the command's icon for one second or until another command starts.
The top bar provides a text status for screen readers.
Canceling a command restores its icon without a confirmation message.
If the cancellation request fails while the command is still running, a message appears below the top bar.

## Alternatives

- **A text notice on the right**, such as "Pushed" or "Canceled", makes the outcome explicit, but competes with controls for space in a narrow panel.
- **Keeping the checkmark visible longer** makes it easier to catch after looking away, but it can linger after the user has seen the result.
