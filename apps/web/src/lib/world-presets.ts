import type { CardCustomField } from "@/components/cards/card-context-types";

export interface WorldTemplatePresetTag {
  name: string;
  color: string;
  templates: Array<{
    name: string;
    fields: CardCustomField[];
  }>;
}

export interface WorldTemplatePreset {
  id: string;
  name: string;
  badge: string;
  description: string;
  tags: WorldTemplatePresetTag[];
}

export interface CampaignPreset {
  id: string;
  name: string;
  system: string;
  description: string;
  coverImage?: string;
  wikiPagesCount: number;
  cardsCount: number;
}

export const WORLD_TEMPLATE_PRESETS: WorldTemplatePreset[] = [
  {
    id: "rpg-fantasia",
    name: "RPG de Fantasia (D&D / Medieval)",
    badge: "Recomendado",
    description:
      "Estrutura pronta para campanhas de RPG: cria automaticamente Tags e Templates completos de Personagens, NPCs, Cidades, Masmorras, Itens Mágicos, Facções, Criaturas, Missões e Eventos na Timeline.",
    tags: [
      {
        name: "Personagem / NPC",
        color: "#f59e0b",
        templates: [
          {
            name: "Ficha de Personagem / Herói",
            fields: [
              { id: "rpg_race", label: "Raça / Espécie", type: "combobox_text", width: "1/3", options: ["Humano", "Elfo", "Anão", "Halfling", "Draconato", "Tiefling", "Meio-Orc"] },
              { id: "rpg_class", label: "Classe / Arquétipo", type: "text", width: "1/3", placeholder: "Ex: Guerreiro, Mago..." },
              { id: "rpg_level", label: "Nível", type: "number", width: "1/3", placeholder: "1" },
              { id: "rpg_alignment", label: "Alinhamento", type: "select_text", width: "1/2", options: ["Leal e Bom", "Neutro e Bom", "Caótico e Bom", "Leal e Neutro", "Neutro", "Caótico e Neutro", "Leal e Mau", "Neutro e Mau", "Caótico e Mau"] },
              { id: "rpg_origin", label: "Cidade / Local de Origem", type: "select_reference", width: "1/2" },
              { id: "rpg_faction", label: "Facção / Guilda", type: "select_reference", width: "1/2" },
              { id: "rpg_status", label: "Status", type: "select_text", width: "1/2", options: ["Vivo", "Desaparecido", "Falecido", "Aprisionado"] },
              { id: "rpg_bg", label: "Motivação & Segredos", type: "textbox", width: "1/1", rowSpan: 2, placeholder: "Histórico breve, objetivos e ganchos..." },
            ],
          },
          {
            name: "NPC / Habitante",
            fields: [
              { id: "npc_role", label: "Ocupação / Título", type: "text", width: "1/2", placeholder: "Ex: Ferreiro, Conselheiro..." },
              { id: "npc_disposition", label: "Atitude com o Grupo", type: "select_text", width: "1/2", options: ["Aliado", "Amigável", "Neutro", "Desconfiado", "Hostil"] },
              { id: "npc_location", label: "Onde Encontrar", type: "select_reference", width: "1/2" },
              { id: "npc_trait", label: "Traço Marcante / Voz", type: "text", width: "1/2", placeholder: "Ex: Cicatriz no olho, sotaque..." },
              { id: "npc_notes", label: "O que Sabe / Oferece", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
        ],
      },
      {
        name: "Localidade",
        color: "#10b981",
        templates: [
          {
            name: "Cidade / Reino",
            fields: [
              { id: "loc_type", label: "Porte", type: "select_text", width: "1/3", options: ["Vila", "Cidade", "Metrópole", "Reino", "Fortaleza"] },
              { id: "loc_pop", label: "População Estimada", type: "text", width: "1/3", placeholder: "Ex: ~25.000 hab." },
              { id: "loc_climate", label: "Clima / Bioma", type: "combobox_text", width: "1/3", options: ["Temperado", "Montanhoso", "Costeiro", "Desértico", "Florestal", "Ártico"] },
              { id: "loc_ruler", label: "Governante / Facção", type: "select_reference", width: "1/2" },
              { id: "loc_parent", label: "Região / Reino Pai", type: "select_reference", width: "1/2" },
              { id: "loc_landmarks", label: "Pontos de Interesse & Comércio", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
          {
            name: "Masmorra / Ruína",
            fields: [
              { id: "dng_level", label: "Nível Recomendado", type: "text", width: "1/3", placeholder: "Ex: Níveis 3-5" },
              { id: "dng_location", label: "Localização", type: "select_reference", width: "1/3" },
              { id: "dng_boss", label: "Ameaça Principal", type: "select_reference", width: "1/3" },
              { id: "dng_hazards", label: "Armadilhas & Segredos", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
        ],
      },
      {
        name: "Item Mágico",
        color: "#38bdf8",
        templates: [
          {
            name: "Artefato / Equipamento",
            fields: [
              { id: "itm_rarity", label: "Raridade", type: "select_text", width: "1/3", options: ["Comum", "Incomum", "Raro", "Muito Raro", "Lendário", "Artefato"] },
              { id: "itm_type", label: "Categoria", type: "combobox_text", width: "1/3", options: ["Arma", "Armadura", "Anel / Amuleto", "Poção", "Pergaminho", "Item Maravilhoso"] },
              { id: "itm_attune", label: "Requer Sintonização", type: "checkbox", width: "1/3" },
              { id: "itm_owner", label: "Portador Atual", type: "select_reference", width: "1/2" },
              { id: "itm_value", label: "Valor (PO)", type: "number", width: "1/2" },
              { id: "itm_effect", label: "Efeitos & Propriedades Mágicas", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
        ],
      },
      {
        name: "Facção / Clã",
        color: "#a855f7",
        templates: [
          {
            name: "Organização / Guilda",
            fields: [
              { id: "fac_leader", label: "Líder / Fundador", type: "select_reference", width: "1/2" },
              { id: "fac_hq", label: "Sede Principal", type: "select_reference", width: "1/2" },
              { id: "fac_influence", label: "Influência", type: "select_text", width: "1/2", options: ["Local", "Regional", "Continental", "Secreta"] },
              { id: "fac_motto", label: "Lema / Símbolo", type: "text", width: "1/2" },
              { id: "fac_goals", label: "Objetivos & Recursos", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
        ],
      },
      {
        name: "Monstro / Criatura",
        color: "#f43f5e",
        templates: [
          {
            name: "Bestiário",
            fields: [
              { id: "mon_type", label: "Tipo de Criatura", type: "combobox_text", width: "1/3", options: ["Aberração", "Besta", "Celestial", "Constructo", "Dragão", "Elemental", "Feérico", "Corruptor", "Morto-Vivo", "Monstruosidade"] },
              { id: "mon_cr", label: "Nível de Desafio (ND)", type: "text", width: "1/3", placeholder: "Ex: ND 5" },
              { id: "mon_habitat", label: "Habitat", type: "select_reference", width: "1/3" },
              { id: "mon_abilities", label: "Habilidades, Fraquezas & Tesouro", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
        ],
      },
      {
        name: "Missão / Quest",
        color: "#ec4899",
        templates: [
          {
            name: "Gancho / Missão",
            fields: [
              { id: "qst_status", label: "Status", type: "select_text", width: "1/3", options: ["Disponível", "Em Andamento", "Concluída", "Falhada"] },
              { id: "qst_patron", label: "Contratante", type: "select_reference", width: "1/3" },
              { id: "qst_place", label: "Local da Missão", type: "select_reference", width: "1/3" },
              { id: "qst_reward", label: "Recompensa", type: "text", width: "1/1", placeholder: "Ex: 500 PO + Favor do Conselho" },
              { id: "qst_steps", label: "Objetivos & Desdobramentos", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
        ],
      },
      {
        name: "Evento Histórico",
        color: "#38bdf8",
        templates: [
          {
            name: "Marco na Timeline",
            fields: [
              { id: "evt_year", label: "Ano / Data Histórica", type: "date", dateFormat: "year", linkToTimeline: true, width: "1/2" },
              { id: "evt_place", label: "Local do Evento", type: "select_reference", width: "1/2" },
              { id: "evt_summary", label: "Consequências no Mundo", type: "textbox", width: "1/1", rowSpan: 2 },
            ],
          },
        ],
      },
    ],
  },
];

// Estrutura pronta para futuras campanhas completas (Wiki + Cards + Mapas + Templates pré-criados)
export const CAMPAIGN_PRESETS: CampaignPreset[] = [];
