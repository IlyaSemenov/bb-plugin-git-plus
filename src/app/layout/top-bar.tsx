import type { ComponentProps } from "react"

import { SyncAlerts } from "../sync/alerts"
import { SyncControls } from "../sync/controls"

import { ViewSwitch } from "./view-switch"

/** Places the view switch beside the sync commands, with room for their errors below both. */
export function TopBar({
  sync,
  viewSwitch,
}: {
  sync: ComponentProps<typeof SyncControls>
  viewSwitch: ComponentProps<typeof ViewSwitch>
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-surface-raised px-3 py-[3px] select-none">
        <SyncControls {...sync} />
        <ViewSwitch {...viewSwitch} />
      </div>
      <SyncAlerts environmentId={sync.environmentId} />
    </>
  )
}
