// Keep output IDs portable, including Windows device names with extensions.
export const outputIdPattern =
  /^(?!(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$))[a-z0-9]+(?:[.-][a-z0-9]+)*$/;
