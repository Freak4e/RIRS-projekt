import { Prisma } from '../generated/prisma/client'
import { prisma } from '../prisma'
import { getAuthorization } from './permissionService'

export const projectListSelect = {
  id: true,
  naslov: true,
  leto_izdaje: true,
} as const

export const projectDetailsSelect = {
  id: true,
  naslov: true,
  podnaslov: true,
  sifra: true,
  leto_izdaje: true,
  prva_izdaja: true,
  navedba_izdaje: true,
  izvirno: true,
  prevod_iz: true,
  izvirni_naslov: true,
  stevilo_znakov_s_presledki: true,
  avtorske_pole: true,
  st_osnovnih_strani: true,
  st_dodatnih_strani: true,
  st_strani_skupaj: true,
  naklada: true,
  tisk_notranje_strani: true,
  tisk_ovitek: true,
  tisk_vezani_listi: true,
  nadizvod: true,
  kapitalni_trak: true,
  kapitalni_trak_tip: true,
  oznacevalna_vrvica: true,
  oznacevalna_vrvica_tip: true,
  dodelava: true,
  cobiss_Id: true,
  jak: true,
  subvencije: true,
  znesek_subvencije: true,
  cena_mpc: true,
  vsebina_za_katalog: true,
  daljsi_sestavek_o_knjigi: true,
  kratek_citat: true,
  avtorji: { select: { id: true, ime: true, priimek: true } },
  prevajalci: { select: { id: true, ime: true, priimek: true } },
  lektorji: { select: { id: true, ime: true, priimek: true } },
  uredniki: { select: { id: true, ime: true, priimek: true } },
  korekturno_branje: { select: { id: true, ime: true, priimek: true } },
  prelom: { select: { id: true, ime: true, priimek: true } },
  oblikovanje: { select: { id: true, ime: true, priimek: true } },
  ilustratorji: { select: { id: true, ime: true, priimek: true } },
  uredniki_na_projektu: { select: { id: true, ime: true, priimek: true, email: true } },
} as const

const completionSelect = {
  ...projectDetailsSelect,
  uredniki_na_projektu: { select: { id: true } },
} as const

const completionScalarFields = [
  'naslov', 'podnaslov', 'navedba_izdaje', 'prevod_iz', 'izvirni_naslov',
  'tisk_notranje_strani', 'tisk_ovitek', 'tisk_vezani_listi', 'kapitalni_trak_tip',
  'oznacevalna_vrvica_tip', 'dodelava', 'cobiss_Id', 'subvencije',
  'vsebina_za_katalog', 'daljsi_sestavek_o_knjigi', 'kratek_citat',
  'sifra', 'leto_izdaje', 'stevilo_znakov_s_presledki', 'st_osnovnih_strani',
  'st_dodatnih_strani', 'st_strani_skupaj', 'naklada', 'avtorske_pole', 'nadizvod',
  'znesek_subvencije', 'cena_mpc', 'prva_izdaja', 'izvirno', 'kapitalni_trak',
  'oznacevalna_vrvica', 'jak',
] as const
const completionRelationFields = [
  'avtorji', 'prevajalci', 'lektorji', 'uredniki', 'korekturno_branje', 'prelom',
  'oblikovanje', 'ilustratorji', 'uredniki_na_projektu',
] as const

export function calculateProjectCompletion(project: Record<string, unknown>) {
  const total = completionScalarFields.length + completionRelationFields.length
  const filled = [
    ...completionScalarFields.map((field) => project[field]),
    ...completionRelationFields.map((field) => project[field]),
  ].filter((value) => {
    if (value === null || value === undefined) return false
    if (typeof value === 'string') return value.trim().length > 0
    if (Array.isArray(value)) return value.length > 0
    return true
  }).length
  return Math.round((filled / total) * 100)
}

function withCompletion<T extends Record<string, unknown>>(project: T) {
  return { ...project, izpolnjenost: calculateProjectCompletion(project) }
}

export type ProjectData = {
  fields: Record<string, string | number | boolean | null>
  authors: Record<string, number[]>
  editorIds?: number[]
}

export type ProjectStatisticsFilters = {
  letoOd?: number
  letoDo?: number
}

function roundToTwoDecimals(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export async function getProjectStatistics(filters: ProjectStatisticsFilters = {}) {
  const yearFilter = filters.letoOd !== undefined || filters.letoDo !== undefined
    ? {
        leto_izdaje: {
          ...(filters.letoOd === undefined ? {} : { gte: filters.letoOd }),
          ...(filters.letoDo === undefined ? {} : { lte: filters.letoDo }),
        },
      }
    : undefined
  const projects = await prisma.knjiga.findMany({
    ...(yearFilter === undefined ? {} : { where: yearFilter }),
    select: completionSelect,
  })
  const prepared = projects.map((project) => ({
    leto: project.leto_izdaje,
    izpolnjenost: calculateProjectCompletion(project),
    cenaMpc: project.cena_mpc === null ? null : Number(project.cena_mpc),
    subvencija: project.znesek_subvencije === null ? null : Number(project.znesek_subvencije),
  }))
  const emptyCount = prepared.filter((project) => project.izpolnjenost === 0).length
  const completedCount = prepared.filter((project) => project.izpolnjenost === 100).length
  const prices = prepared.flatMap((project) => project.cenaMpc === null ? [] : [project.cenaMpc])
  const subsidies = prepared.flatMap((project) => project.subvencija === null || project.subvencija <= 0 ? [] : [project.subvencija])
  const years = new Map<number | null, number[]>()
  for (const project of prepared) {
    const values = years.get(project.leto) ?? []
    values.push(project.izpolnjenost)
    years.set(project.leto, values)
  }

  return {
    filtri: { letoOd: filters.letoOd ?? null, letoDo: filters.letoDo ?? null },
    povzetek: {
      steviloProjektov: prepared.length,
      praznihProjektov: emptyCount,
      projektovVTeku: prepared.length - emptyCount - completedCount,
      dokoncanihProjektov: completedCount,
      povprecnaIzpolnjenost: prepared.length === 0
        ? 0
        : Math.round(prepared.reduce((sum, project) => sum + project.izpolnjenost, 0) / prepared.length),
    },
    financniPodatki: {
      povprecnaCenaMpc: prices.length === 0 ? null : roundToTwoDecimals(prices.reduce((sum, price) => sum + price, 0) / prices.length),
      skupniZnesekSubvencij: roundToTwoDecimals(subsidies.reduce((sum, subsidy) => sum + subsidy, 0)),
      steviloSubvencioniranihProjektov: subsidies.length,
    },
    poLetih: [...years.entries()]
      .sort(([first], [second]) => first === null ? 1 : second === null ? -1 : first - second)
      .map(([leto, completions]) => ({
        leto,
        steviloProjektov: completions.length,
        povprecnaIzpolnjenost: Math.round(completions.reduce((sum, completion) => sum + completion, 0) / completions.length),
      })),
  }
}

function projectCreateData(data: ProjectData): Prisma.KnjigaCreateInput {
  return {
    ...data.fields,
    avtorji: { connect: (data.authors.avtorji ?? []).map((id) => ({ id })) },
    prevajalci: { connect: (data.authors.prevajalci ?? []).map((id) => ({ id })) },
    lektorji: { connect: (data.authors.lektorji ?? []).map((id) => ({ id })) },
    uredniki: { connect: (data.authors.uredniki ?? []).map((id) => ({ id })) },
    korekturno_branje: { connect: (data.authors.korekturno_branje ?? []).map((id) => ({ id })) },
    prelom: { connect: (data.authors.prelom ?? []).map((id) => ({ id })) },
    oblikovanje: { connect: (data.authors.oblikovanje ?? []).map((id) => ({ id })) },
    ilustratorji: { connect: (data.authors.ilustratorji ?? []).map((id) => ({ id })) },
    uredniki_na_projektu: { connect: (data.editorIds ?? []).map((id) => ({ id })) },
  } as Prisma.KnjigaCreateInput
}

async function getProjectAccess(userId: number) {
  const authorization = await getAuthorization(userId)
  if (!authorization) return null
  return {
    canSeeAll: authorization.permissions.includes('PROJEKTI_VSI') || authorization.permissions.includes('PROJEKTI_UPRAVLJANJE'),
    canSeeAssigned: authorization.permissions.includes('PROJEKTI_DODELJENI'),
    canEdit: authorization.permissions.includes('PROJEKTI_UREJANJE') || authorization.permissions.includes('PROJEKTI_UPRAVLJANJE'),
    canManage: authorization.permissions.includes('PROJEKTI_UPRAVLJANJE'),
  }
}

export async function canManageProjectAssignments(userId: number) {
  return (await getProjectAccess(userId))?.canManage ?? false
}

export async function areEditorIdsValid(ids: number[]) {
  if (ids.length === 0) return true
  const editors = await prisma.uporabnik.findMany({
    where: { id: { in: ids }, vloge: { has: 'UREDNIK' } },
    select: { id: true },
  })
  return editors.length === new Set(ids).size
}

export async function getProjects(userId: number) {
  const access = await getProjectAccess(userId)
  if (!access) return []
  const projects = await prisma.knjiga.findMany({
    ...(access.canSeeAll ? {} : access.canSeeAssigned
      ? { where: { uredniki_na_projektu: { some: { id: userId } } } }
      : { where: { id: -1 } }),
    select: completionSelect,
    orderBy: [{ naslov: 'asc' }, { id: 'asc' }],
  })
  return projects.map((project) => ({
    id: project.id,
    naslov: project.naslov,
    leto_izdaje: project.leto_izdaje,
    izpolnjenost: calculateProjectCompletion(project),
  }))
}

export async function getProjectById(userId: number, id: number) {
  const access = await getProjectAccess(userId)
  if (!access) return null
  const project = await prisma.knjiga.findFirst({
    where: {
      id,
      ...(access.canSeeAll ? {} : access.canSeeAssigned
        ? { uredniki_na_projektu: { some: { id: userId } } }
        : { id: -1 }),
    },
    select: completionSelect,
  })
  return project ? withCompletion(project) : null
}

export function createProject(data: ProjectData) {
  return prisma.knjiga.create({ data: projectCreateData(data), select: projectDetailsSelect })
}

export async function updateProject(id: number, userId: number, data: ProjectData) {
  const access = await getProjectAccess(userId)
  if (!access?.canEdit || !(await getProjectById(userId, id))) return null
  const editorAssignment = data.editorIds === undefined
    ? {}
    : { uredniki_na_projektu: { set: data.editorIds.map((editorId) => ({ id: editorId })) } }
  return prisma.knjiga.update({
    where: { id },
    data: {
      ...data.fields,
      avtorji: { set: (data.authors.avtorji ?? []).map((id) => ({ id })) },
      prevajalci: { set: (data.authors.prevajalci ?? []).map((id) => ({ id })) },
      lektorji: { set: (data.authors.lektorji ?? []).map((id) => ({ id })) },
      uredniki: { set: (data.authors.uredniki ?? []).map((id) => ({ id })) },
      korekturno_branje: { set: (data.authors.korekturno_branje ?? []).map((id) => ({ id })) },
      prelom: { set: (data.authors.prelom ?? []).map((id) => ({ id })) },
      oblikovanje: { set: (data.authors.oblikovanje ?? []).map((id) => ({ id })) },
      ilustratorji: { set: (data.authors.ilustratorji ?? []).map((id) => ({ id })) },
      ...editorAssignment,
    },
    select: projectDetailsSelect,
  })
}

export async function deleteProject(id: number, userId: number) {
  if (!(await getProjectById(userId, id))) return null
  return prisma.knjiga.delete({ where: { id } })
}
