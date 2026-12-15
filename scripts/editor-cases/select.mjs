// The menu may be portalled outside the inspector or dialog that owns it.
async function openChoices(trigger) {
  await trigger.click();
  const popup = trigger.page().locator("[data-select-popup]");
  await popup.getByRole("listbox").waitFor();
  return popup;
}

export async function selectChoice(trigger, choice) {
  const popup = await openChoices(trigger);
  const option =
    typeof choice === "string"
      ? popup.locator('[role="option"][data-value=' + JSON.stringify(choice) + "]")
      : popup.getByRole("option", {name: choice.label, exact: true});
  await option.click();
  await popup.waitFor({state: "hidden"});
}

export async function readChoices(trigger) {
  const popup = await openChoices(trigger);
  const options = await popup.getByRole("option").evaluateAll((items) =>
    items.map((item) => ({
      label: item.innerText,
      value: item.getAttribute("data-value"),
      selected: item.getAttribute("aria-selected") === "true",
      disabled: item.getAttribute("aria-disabled") === "true",
      group: item.closest('[role="group"]')?.getAttribute("aria-label"),
    })),
  );
  await popup.getByRole("searchbox").press("Escape");
  await popup.waitFor({state: "hidden"});
  return options;
}
