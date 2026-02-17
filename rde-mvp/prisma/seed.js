const {
  PrismaClient,
  ParameterType,
  ProjectParameterStatus,
  SubmissionStatus,
  PeriodType
} = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  await prisma.submissionParameterValue.deleteMany();
  await prisma.periodSubmission.deleteMany();
  await prisma.period.deleteMany();
  await prisma.projectParameter.deleteMany();
  await prisma.parameterTemplate.deleteMany();
  await prisma.programProject.deleteMany();
  await prisma.project.deleteMany();
  await prisma.program.deleteMany();

  const program = await prisma.program.create({
    data: {
      name: "IQRM RDE Program",
      code: "IQRM-RDE"
    }
  });

  const projects = await prisma.$transaction([
    prisma.project.create({
      data: {
        name: "Project Alpha",
        code: "ALPHA"
      }
    }),
    prisma.project.create({
      data: {
        name: "Project Beta",
        code: "BETA"
      }
    })
  ]);

  await prisma.programProject.createMany({
    data: projects.map((project) => ({
      programId: program.id,
      projectId: project.id
    }))
  });

  const performanceTemplates = [
    ["Excavation Progress", "excavation_progress"],
    ["Concrete Pour Volume", "concrete_pour_volume"],
    ["Rebar Installation", "rebar_installation"],
    ["Formwork Completion", "formwork_completion"],
    ["Masonry Output", "masonry_output"],
    ["Piping Installation", "piping_installation"],
    ["Electrical Cabling", "electrical_cabling"],
    ["Testing Completion", "testing_completion"]
  ];

  const stoppageTemplates = [
    ["Weather Delay", "weather_delay"],
    ["Equipment Failure", "equipment_failure"],
    ["Material Shortage", "material_shortage"],
    ["Permit Hold", "permit_hold"]
  ];

  const templates = [];

  for (const [name, key] of performanceTemplates) {
    templates.push(
      await prisma.parameterTemplate.create({
        data: {
          programId: program.id,
          name,
          key,
          parameterType: ParameterType.performance
        }
      })
    );
  }

  for (const [name, key] of stoppageTemplates) {
    templates.push(
      await prisma.parameterTemplate.create({
        data: {
          programId: program.id,
          name,
          key,
          parameterType: ParameterType.stoppage
        }
      })
    );
  }

  for (const project of projects) {
    for (const template of templates) {
      const shouldDisable =
        (project.code === "ALPHA" && ["permit_hold", "equipment_failure"].includes(template.key)) ||
        (project.code === "BETA" && ["rebar_installation", "weather_delay"].includes(template.key));

      await prisma.projectParameter.create({
        data: {
          projectId: project.id,
          templateId: template.id,
          status: shouldDisable ? ProjectParameterStatus.disabled : ProjectParameterStatus.active
        }
      });
    }
  }

  const firstMonday = new Date("2026-01-05T00:00:00.000Z");
  const weekMs = 7 * 24 * 60 * 60 * 1000;

  const periods = [];
  for (let i = 0; i < 8; i += 1) {
    const startDate = new Date(firstMonday.getTime() + i * weekMs);
    const endDate = new Date(startDate.getTime() + 6 * 24 * 60 * 60 * 1000);

    periods.push(
      await prisma.period.create({
        data: {
          programId: program.id,
          name: `W${String(i + 1).padStart(2, "0")} 2026`,
          periodType: PeriodType.weekly,
          startDate,
          endDate
        }
      })
    );
  }

  const alphaProject = projects.find((project) => project.code === "ALPHA");
  const firstPeriod = periods[0];

  const draftSubmission = await prisma.periodSubmission.create({
    data: {
      projectId: alphaProject.id,
      periodId: firstPeriod.id,
      status: SubmissionStatus.draft
    }
  });

  const alphaParameters = await prisma.projectParameter.findMany({
    where: {
      projectId: alphaProject.id,
      status: ProjectParameterStatus.active
    },
    include: {
      template: true
    },
    orderBy: {
      id: "asc"
    }
  });

  const seedValues = alphaParameters.slice(0, 6).map((projectParameter, idx) => {
    const base = idx + 1;
    return {
      submissionId: draftSubmission.id,
      projectParameterId: projectParameter.id,
      plannedValue: 100 + base * 10,
      actualValue: 80 + base * 8,
      executedQty: 70 + base * 5,
      remainingQty: 30 - base,
      percentComplete: 60 + base * 5,
      crewCount: 6 + idx,
      stoppageCount: projectParameter.template.parameterType === ParameterType.stoppage ? base : 0,
      downtimeHoursTotal: projectParameter.template.parameterType === ParameterType.stoppage ? base * 0.5 : 0,
      isApplicable: true
    };
  });

  await prisma.submissionParameterValue.createMany({
    data: seedValues
  });

  const counts = {
    programs: await prisma.program.count(),
    projects: await prisma.project.count(),
    parameterTemplates: await prisma.parameterTemplate.count(),
    projectParameters: await prisma.projectParameter.count(),
    periods: await prisma.period.count(),
    periodSubmissions: await prisma.periodSubmission.count(),
    submissionParameterValues: await prisma.submissionParameterValue.count()
  };

  console.log("Seed complete:", counts);
}

main()
  .catch((error) => {
    console.error("Seed failed", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
