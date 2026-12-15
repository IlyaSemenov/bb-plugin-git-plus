// The bb frontend entry of Git Plus: registers the Git tab and the command that toggles it.

import { definePluginApp } from "@get-bb/plugin-sdk/app"

import { focusGitTab, isGitTabFocused } from "./bb/focus"
import { GitTab, gitTabRef, isGitTabListed, isGitTabShowing } from "./bb/tab"
import { useIsGitTabVisible } from "./bb/tab-visibility"

export default definePluginApp(app => {
  app.slots.experimental_tab({
    ...gitTabRef,
    title: "Git",
    icon: "git-plus/git-plus",
    layout: "flush",
    useVisible: useIsGitTabVisible,
    component: GitTab,
  })

  app.commands.register({
    id: "toggle",
    title: "Toggle Git",
    defaultShortcut: { key: "g", mod: true },
    isAvailable: ({ panel }) => isGitTabListed(panel),
    run: ({ panel, threadId }) => {
      if (threadId !== null && isGitTabShowing(panel) && !isGitTabFocused(threadId)) {
        focusGitTab(threadId)
        return
      }
      panel.toggleTab({ tab: gitTabRef })
    },
  })
})
