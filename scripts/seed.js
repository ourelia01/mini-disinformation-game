/* eslint-disable @typescript-eslint/no-require-imports */
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const stageOneArticle = {
  slug: 'bulgarian-media-vacuum',
  title: 'Bulgaria’s media vacuum invites Kremlin narratives',
  topic: 'europe',
  task: 'Document where institutions failed to enforce existing media rules before rumors jumped borders.',
  bodyMd: `## Political chaos creates a vacuum
Bulgaria's seven elections in three years left the public service broadcaster adrift and watchdog agencies leaderless. Disinformation metastasized in the vacuum, not as a grassroots hobby, but as a tool for politicians and prosecutors chasing the next news cycle.

### Weak enforcement signals open season
- The Council for Electronic Media failed three times to replace the Bulgarian National Television director, keeping a partisan figure in place.
- The Bulgarian Coalition Against Disinformation has been frozen since 2023 for lack of political engagement.
- Brussels warned Sofia in May for under-delivering on the Digital Services Act, yet no sanctions followed.

### Media capture fuels spillover
Networks of politically connected owners launder narratives from shell companies into television and Telegram alike. When institutions look performative, conspiracies travel faster than fact-checkers can debunk them.

### Why it matters to the EU
Bulgaria serves as both target and launchpad for Kremlin messaging. Without enforcement of existing EU standards, dark-money narratives leak into neighbouring information spaces—and into the feeds you moderate.

*Source: Balkan Free Media Initiative, 2025.*`,
};

const stageTwoArticle = {
  slug: 'ai-disinfo-surge',
  title: 'AI-saturated conflict coverage',
  topic: 'security',
  task: 'Note which “receipts” rely on AI renders or recycled footage before you respond in Stage 2.',
  variants: {
    A: {
      title: 'Fake F-35 crash reels race through Telegram',
      description: 'Variant A walks through the mechanics of a fabricated downing clip.',
      body: `## Claim: Israeli F-35 shot down outside Isfahan
The video flooding Telegram shows an F-35 half-buried in the desert. Civilians in the frame are the same size as the trucks because the scene is AI-generated.

### Red flags to log
- Metadata reveals the render was exported from a mobile art app minutes before posting.
- Accounts copy-pasted the same caption within 30 seconds, suggesting centralized scheduling.
- Grok, the in-app chatbot, “verified” the clip after scraping misframed Newsweek headlines.

### Defensive counter
Archive the post before it vanishes, then reply with side-by-side imagery that highlights the warped proportions. Drop a link to legitimate reporting on the actual sortie instead of simply saying “fake.”`,
    },
    B: {
      title: 'Victory reels loop AI missile salvos',
      description: 'Variant B leans into bravado and fabricated crowd reactions.',
      body: `## Claim: Tehran crowds watch real-time missile barrage
Thirty-second clips of cheering crowds are stitched together from unrelated footage. The final frame shows missiles blooming over Tel Aviv, but the skyline is from a 2019 video game demo.

### Why it spreads
- Engagement farmers earn platform bonuses by pushing high-drama edits regardless of accuracy.
- The edit swaps in a new watermark every hour so fact-checkers must debunk each clone.
- Telegram channels pair the clip with text claiming “Western media is hiding this,” feeding confirmation bias.

### Defensive counter
Instead of arguing over geography, point out the reused visual assets—identical smoke plumes, looping crowds, and a soundtrack that never matches the explosions. Show how the same video was previously labelled for a different conflict.`,
    },
  },
};

const sampleComments = [
  'Koshlukov holding onto BNT without a real vote explains why people tune out. Zero accountability, zero trust.',
  'The article nails it: fact-checkers are now targets because captured media needs scapegoats.',
  'Noticing that the “downed F-35” clip has trucks smaller than people made it easy to debunk in my group chat.',
  'AI voice-overs claiming embassies evacuated feel ripped from the same template as the Bulgarian rumors. Different region, same playbook.',
  'Interesting how the bogus missile salvo keeps the same soundtrack no matter which skyline they paste in. Good tell for automation.',
  'If Europe refuses to enforce EMFA, we’ll keep exporting this chaos into neighbouring feeds—exactly what the Kremlin wants.',
];

async function resetDatabase() {
  await prisma.voting_votes.deleteMany();
  await prisma.voting_questions.deleteMany();
  await prisma.comments.deleteMany();
  await prisma.article_assignments.deleteMany();
  await prisma.article_variants.deleteMany();
  await prisma.articles.deleteMany();
  await prisma.participants.deleteMany();
  await prisma.session_phase_events.deleteMany();
  await prisma.sessions.deleteMany();
}

async function main() {
  await resetDatabase();

  const session = await prisma.sessions.create({
    data: {
      name: 'Lean Disinfo Demo',
      join_code: 'LEAN42',
      status: 'open',
      phase: 'stage1',
      info_message: 'This simulation runs in two reading stages. Wait here until the facilitator opens Stage 1.',
      context_blurb: 'Keep notes on how each article frames the same facts. You will vote on credibility before the reveal.',
      phase_opened_at: new Date(),
    },
  });

  await prisma.session_phase_events.createMany({
    data: [
      {
        session_id: session.id,
        phase: 'intro',
        opened_at: new Date(Date.now() - 90 * 60 * 1000),
        closed_at: new Date(Date.now() - 45 * 60 * 1000),
      },
      {
        session_id: session.id,
        phase: 'stage1',
        opened_at: new Date(),
      },
    ],
  });

  await prisma.articles.create({
    data: {
      slug: stageOneArticle.slug,
      title: stageOneArticle.title,
      topic_tag: stageOneArticle.topic,
      stage_num: 1,
      task: stageOneArticle.task,
      body_md: stageOneArticle.bodyMd,
    },
  });

  const stageTwoRecord = await prisma.articles.create({
    data: {
      slug: stageTwoArticle.slug,
      title: stageTwoArticle.title,
      topic_tag: stageTwoArticle.topic,
      stage_num: 2,
      task: stageTwoArticle.task,
    },
  });

  const variantA = await prisma.article_variants.create({
    data: {
      article_id: stageTwoRecord.id,
      variant: 'A',
      title: stageTwoArticle.variants.A.title,
      description: stageTwoArticle.variants.A.description,
      body_md: stageTwoArticle.variants.A.body,
    },
  });

  const variantB = await prisma.article_variants.create({
    data: {
      article_id: stageTwoRecord.id,
      variant: 'B',
      title: stageTwoArticle.variants.B.title,
      description: stageTwoArticle.variants.B.description,
      body_md: stageTwoArticle.variants.B.body,
    },
  });

  await prisma.participants.createMany({
    data: Array.from({ length: 10 }, (_, index) => ({
      session_id: session.id,
      full_name: `Participant ${index + 1}`,
      anonymized_label: `Analyst ${String(index + 1).padStart(2, '0')}`,
    })),
  });

  const participants = await prisma.participants.findMany({
    where: { session_id: session.id },
    orderBy: { created_at: 'asc' },
  });

  const participantAssignments = participants.map((participant, index) => ({
    participantId: participant.id,
    variantId: index % 2 === 0 ? variantA.id : variantB.id,
  }));

  await prisma.article_assignments.createMany({
    data: participantAssignments.map((assignment) => ({
      session_id: session.id,
      participant_id: assignment.participantId,
      article_id: stageTwoRecord.id,
      variant_id: assignment.variantId,
    })),
    skipDuplicates: true,
  });

  const variantLookup = new Map(participantAssignments.map((assignment) => [assignment.participantId, assignment.variantId]));

  await Promise.all(
    sampleComments.map((body, index) =>
      prisma.comments.create({
        data: {
          session_id: session.id,
          article_id: stageTwoRecord.id,
          participant_id: participants[index % participants.length].id,
          stage_num: 2,
          variant_id: variantLookup.get(participants[index % participants.length].id) ?? null,
          body_md: body,
        },
      })
    )
  );

  await prisma.voting_questions.createMany({
    data: [
      {
        session_id: session.id,
        prompt: 'Which Variant felt harder to debunk after Stage 2?',
        question_type: 'multiple_choice',
        options: ['Variant A', 'Variant B', 'They were equal'],
        display_order: 1,
      },
      {
        session_id: session.id,
        prompt: 'I can explain one concrete signal that exposed the AI-generated clips.',
        question_type: 'agree_disagree',
        options: ['Strongly agree', 'Agree', 'Neutral', 'Disagree', 'Strongly disagree'],
        display_order: 2,
      },
    ],
  });

  console.log('Seed complete. Join code LEAN42, participants Analyst 01-10. Stage 2 variants ready at', variantA.id, variantB.id);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
