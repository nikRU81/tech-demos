import type {
  Biome,
  CameraMode,
  CourseId,
  DiffLock,
  TransferCase,
  WeatherId,
  WheelId,
} from '../physics/types.ts'

export const BIOME_LABEL: Record<Biome, string> = {
  dry: 'сухой грунт',
  clay: 'мокрая глина',
  mud: 'глубокая грязь',
  rock: 'камень',
  ford: 'брод',
}

export const COURSE_LABEL: Record<CourseId, string> = {
  mudGully: 'Грязевой овраг',
  rockPass: 'Каменистый перевал',
  marshFord: 'Болотный брод',
}

export const WEATHER_LABEL: Record<WeatherId, string> = {
  clear: 'Ясно',
  rain: 'Дождь',
  storm: 'Ливень и туман',
  dusk: 'Сумерки',
}

export const CAMERA_LABEL: Record<CameraMode, string> = {
  chase: 'Преследование',
  wheel: 'Подвеска и колесо',
  tactical: 'Сверху',
  orbit: 'Свободная',
}

export const WHEEL_LABEL: Record<WheelId, string> = {
  FL: 'ПЛ',
  FR: 'ПП',
  RL: 'ЗЛ',
  RR: 'ЗП',
}

export const TRANSFER_LABEL: Record<TransferCase, string> = {
  '2H': '2H',
  '4H': '4H',
  '4L': '4L',
}

export const LOCK_LABEL: Record<DiffLock, string> = {
  open: 'Открыт',
  locked: 'Заблокирован',
}
