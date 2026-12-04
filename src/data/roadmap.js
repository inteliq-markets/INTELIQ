/**
 * The roadmap on the overview's "For creators" section.
 * Move `status` along as phases land: 'done' | 'now' | 'next' | 'soon'.
 * Exactly one phase should be 'now'; it is marked "We are here".
 */
export const phases = [
  {
    n: '01',
    status: 'done',
    title: 'Built and tested',
    body: 'The decision loop, the risk limits and the simulator: every scenario we could throw at it, before any real pool.',
  },
  {
    n: '02',
    status: 'now',
    title: 'Training on our own token',
    body: 'Running on our own pool and learning from every move it makes, while we keep improving it. Everything it does is public in the app.',
  },
  {
    n: '03',
    status: 'next',
    title: 'Live on our own token',
    body: 'Real trades on our token, small and capped at first, with the same risk limits and people watching.',
  },
  {
    n: '04',
    status: 'soon',
    title: 'Open to other developers',
    body: 'A version for other creators and developers on Montra, so they can run it on their own tokens.',
  },
]
