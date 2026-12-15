// The bb frontend entry of Git Sieve: registers the Git Sieve tab and the command that toggles it.

import { definePluginApp } from "@get-bb/plugin-sdk/app"

import { focusSieve, isSieveFocused } from "./bb/focus"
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
      if (threadId !== null && isSieveTabShowing(panel) && !isSieveFocused(threadId)) {
        focusSieve(threadId)
        return
      }
      panel.toggleTab({ tab: sieveTabRef })
    },
  })
})
