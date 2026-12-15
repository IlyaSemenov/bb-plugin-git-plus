// The bb frontend entry of Git Sieve: registers the Git Sieve tab and the command that toggles it.

import { definePluginApp } from "@get-bb/plugin-sdk/app"

import { focusSieve, isFocusOnSieveList } from "./bb/focus"
import { isSieveTabListed, isSieveTabShowing, SieveTab, sieveTabRef } from "./bb/tab"
import { useIsSieveTabVisible } from "./bb/tab-visibility"

export default definePluginApp(app => {
  app.slots.experimental_tab({
    ...sieveTabRef,
    title: "Git Sieve",
    icon: "Filter",
    layout: "flush",
    useVisible: useIsSieveTabVisible,
    component: SieveTab,
  })

  app.commands.register({
    id: "toggle-sieve",
    title: "Git Sieve: toggle",
    defaultShortcut: { key: "g", mod: true },
    isAvailable: ({ panel }) => isSieveTabListed(panel),
    run: ({ panel, threadId }) => {
      // While the tab shows, the shortcut brings the focus to its list first, and closes the panel only from a list.
      if (threadId !== null && isSieveTabShowing(panel) && !isFocusOnSieveList(threadId)) {
        focusSieve(threadId)
        return
      }
      panel.toggleTab({ tab: sieveTabRef })
    },
  })
})
