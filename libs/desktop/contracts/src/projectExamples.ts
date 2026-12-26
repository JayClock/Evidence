// Reuse the pinned revisions from the docs examples guide and business-patterns
// page. For repos linked without a revision, pin their verified default-branch commit.
const projectExampleUrls: Readonly<Record<string, string>> = {
  'goods-procurement':
    'https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557',
  'freight-transport':
    'https://github.com/evidence-modeling/example-freight-dispatch/tree/6fff7727de63a16739bd91760c2931d8d57b69bf',
  'insurance-settlement':
    'https://github.com/evidence-modeling/example-insurance-claim/tree/88a088ed3f6a5aa518140771ecf50ebdac3865ed',
  'iterative-delivery':
    'https://github.com/evidence-modeling/example-sprint-delivery/tree/314a7628ae0b1598d76e83f7208aea250c73f425',
  'video-entitlement':
    'https://github.com/evidence-modeling/example-video-vip-membership/tree/7d36f395b1af475c354f57ee7eea1b836bddcb5e',
  'content-subscription':
    'https://github.com/evidence-modeling/example-column-subscription/tree/b8813403f873013f179cf00379eea28c7e3cc94f',
  'goal-assessment':
    'https://github.com/evidence-modeling/example-performance-agreement/tree/4f3f3d446dce8ba9a58da5a6616b65fed0b28515',
  'retail-order':
    'https://github.com/evidence-modeling/example-multi-channel-retail/tree/5f8e61e96ea1197104e244e59512b1c33939a79f',
  'venue-reservation':
    'https://github.com/evidence-modeling/example-venue-booking-cancellation/tree/75002c49ebd375271cf2c4def855a2aedb7427e2',
  'metered-billing':
    'https://github.com/evidence-modeling/example-saas-usage-billing/tree/7980deffa58be3d91ce9dbe10587741452e0d23e',
  'renovation-project':
    'https://github.com/evidence-modeling/example-home-renovation/tree/1228df1161d845fd37ffa6a613bff461f33df078',
  'laboratory-service':
    'https://github.com/evidence-modeling/example-lab-testing-commission/tree/b081b91f107a7866d5b8b78a39550bfb58aa2dfe',
};

export function hasProjectExample(archetypeId: string): boolean {
  return Object.hasOwn(projectExampleUrls, archetypeId);
}

export function getProjectExampleUrl(archetypeId: string): string | undefined {
  return hasProjectExample(archetypeId)
    ? projectExampleUrls[archetypeId]
    : undefined;
}
