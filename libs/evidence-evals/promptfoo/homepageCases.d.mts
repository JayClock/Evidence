interface HomepageCase {
  description: string;
  metadata: { presetId: string };
  vars: {
    request: string;
    criterion: string;
    material: string;
    checks: unknown;
  };
}

export default function generateHomepageCases(): Promise<HomepageCase[]>;
