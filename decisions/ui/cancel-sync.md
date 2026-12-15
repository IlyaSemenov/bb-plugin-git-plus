# Canceling a sync command

## Chosen design

While Fetch, Pull, or Push runs, clicking its button cancels the command.
The button keeps its label and count so the buttons beside it stay in place.
A spinner replaces the icon, and hovering over the button shows a red cross and a tooltip such as `Cancel git pull`.

A double click on Fetch can cancel the fetch it just started.
Pull and Push start only after confirmation in a dialog.

## Alternatives

- **A separate Cancel button** makes cancellation easier to find and avoids accidental cancellation on a double click, but takes space away from notices in the sync bar.
- **Changing the button's label to Cancel** makes the action clear without hovering, but hides the command name and can shift neighboring buttons if the label changes width.
