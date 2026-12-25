/** Events of the menus. Unlike `GameEvents`, their bus outlives the runs. */
export type UiEvents = {
  'ui:click': undefined;
  'ui:purchase': undefined;
  /** An offer was removed from the run. */
  'ui:banish': undefined;
  /** The mute setting was changed, possibly by the keyboard shortcut. */
  'ui:mutechanged': undefined;
};
