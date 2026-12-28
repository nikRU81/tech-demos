export type PresetId =
  | "uralstankomash"
  | "robotechnika"
  | "radiocontur"
  | "priborkontur"
  | "tochosnastka"

export type EnterprisePreset = {
  id: PresetId
  enterprise: string
  product: string
  okpd2: string
  groupId: string | null
  note11Type: string | null
  note29Name: string | null
  note57Name: string | null
  sectorHint: string
}

export const PRESETS: EnterprisePreset[] = [
  {
    id: "uralstankomash",
    enterprise: "ООО «УралСтанкоМаш»",
    product: "Токарно-фрезерный обрабатывающий центр с ЧПУ",
    okpd2: "28.41.2",
    groupId: "0008",
    note11Type: "Токарно-фрезерные обрабатывающие центры (с фрезерным шпинделем)",
    note29Name: null,
    note57Name: null,
    sectorHint: "Станкостроение",
  },
  {
    id: "robotechnika",
    enterprise: "ООО «РобоТехника-М»",
    product: "Шарнирно-сочленённый промышленный робот",
    okpd2: "из 28.99.39.200",
    groupId: "0015",
    note11Type: null,
    note29Name: null,
    note57Name:
      "Шарнирно-сочлененные промышленные роботы и робототехнические устройства на базе шарнирно-сочлененных промышленных роботов",
    sectorHint: "Робототехника и автоматизация",
  },
  {
    id: "radiocontur",
    enterprise: "АО «РадиоКонтур»",
    product: "Интегральная схема первого уровня",
    okpd2: "из 26.11.3",
    groupId: "1151",
    note11Type: null,
    note29Name: null,
    note57Name: null,
    sectorHint: "Радиоэлектроника и ЭКБ",
  },
  {
    id: "priborkontur",
    enterprise: "АО «ПриборКонтур»",
    product: "Датчик давления",
    okpd2: "из 26.51.52.130",
    groupId: "1930",
    note11Type: null,
    note29Name: "Датчики давления",
    note57Name: null,
    sectorHint: "Приборостроение",
  },
  {
    id: "tochosnastka",
    enterprise: "ООО «ТочОснастка»",
    product: "Формы литейные",
    okpd2: "25.73.50.110",
    groupId: null,
    note11Type: null,
    note29Name: null,
    note57Name: null,
    sectorHint: "Изделие вне приложения, маршрут СТ-1",
  },
]
