"use client";

import React, { useState, useMemo } from "react";
import { CardCustomField, CardTagTemplateItem } from "@/components/cards/card-context-types";
import { CardTagItem } from "@/components/cards/ManageTagsModal";
import { AddFieldModal } from "@/components/cards/AddFieldModal";
import {
  LayoutTemplate,
  Plus,
  Tag,
  Trash2,
  Edit2,
  Save,
  CheckCircle2,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Layers,
  Sparkles,
} from "lucide-react";

interface TemplatesManagerClientProps {
  projectId: string;
  projectName: string;
  initialTags: CardTagItem[];
  canEdit: boolean;
}

const TAG_COLOR_PRESETS = [
  "#f59e0b",
  "#38bdf8",
  "#10b981",
  "#a855f7",
  "#f43f5e",
  "#ec4899",
  "#94a3b8",
];

function parseTemplateFields(raw: CardCustomField[] | string | undefined): CardCustomField[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function TemplatesManagerClient({
  projectId,
  projectName,
  initialTags,
  canEdit,
}: TemplatesManagerClientProps) {
  const [tags, setTags] = useState<CardTagItem[]>(initialTags);
  const [filterTagId, setFilterTagId] = useState<string>("all");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Criação rápida de Tag
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#f59e0b");
  const [creatingTag, setCreatingTag] = useState(false);

  // Editor de Template (Novo ou Existente)
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [originalTagId, setOriginalTagId] = useState<string>("");
  const [tplName, setTplName] = useState("");
  const [tplTagId, setTplTagId] = useState<string>(initialTags[0]?.id || "");
  const [tplBanner, setTplBanner] = useState("");
  const [tplAvatar, setTplAvatar] = useState("");
  const [tplFields, setTplFields] = useState<CardCustomField[]>([]);
  const [savingTpl, setSavingTpl] = useState(false);

  // Modal de Campo
  const [fieldModalOpen, setFieldModalOpen] = useState(false);
  const [fieldToEdit, setFieldToEdit] = useState<CardCustomField | null>(null);

  const notify = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const refreshTags = async () => {
    const res = await fetch(`/api/cards/tags?worldId=${projectId}`);
    if (res.ok) {
      const data = await res.json();
      setTags(data.tags || []);
    }
  };

  const allTemplates = useMemo(() => {
    const list: Array<{ tag: CardTagItem; template: CardTagTemplateItem }> = [];
    for (const tag of tags) {
      for (const tpl of tag.templates || []) {
        list.push({ tag, template: tpl });
      }
    }
    if (filterTagId === "all") return list;
    return list.filter((item) => item.tag.id === filterTagId);
  }, [tags, filterTagId]);

  const handleStartNewTemplate = (preselectedTagId?: string) => {
    setSelectedTemplateId(null);
    setOriginalTagId("");
    setTplName("");
    setTplTagId(preselectedTagId || tags[0]?.id || "");
    setTplBanner("");
    setTplAvatar("");
    setTplFields([]);
  };

  const handleSelectTemplate = (tag: CardTagItem, tpl: CardTagTemplateItem) => {
    setSelectedTemplateId(tpl.id);
    setOriginalTagId(tag.id);
    setTplName(tpl.name);
    setTplTagId(tag.id);
    setTplBanner(tpl.defaultBanner || "");
    setTplAvatar(tpl.defaultAvatar || "");
    setTplFields(parseTemplateFields(tpl.fields));
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    setCreatingTag(true);
    try {
      const res = await fetch("/api/cards/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          worldId: projectId,
          name: newTagName.trim(),
          color: newTagColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao criar tag");
      setNewTagName("");
      await refreshTags();
      if (!tplTagId && data.tag?.id) setTplTagId(data.tag.id);
      notify("ok", `Tag "${data.tag.name}" criada com sucesso!`);
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setCreatingTag(false);
    }
  };

  const handleSaveField = (field: CardCustomField) => {
    setTplFields((prev) => {
      const idx = prev.findIndex((f) => f.id === field.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = field;
        return next;
      }
      return [...prev, field];
    });
    setFieldModalOpen(false);
    setFieldToEdit(null);
  };

  const moveField = (index: number, delta: -1 | 1) => {
    setTplFields((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplName.trim() || !tplTagId) {
      notify("err", "Informe o nome do template e selecione uma Tag vinculada.");
      return;
    }

    setSavingTpl(true);
    try {
      if (selectedTemplateId && originalTagId) {
        // Atualiza template existente (inclusive podendo trocar a tag vinculada)
        const res = await fetch(
          `/api/cards/tags/${originalTagId}/templates/${selectedTemplateId}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: tplName.trim(),
              fields: tplFields,
              defaultBanner: tplBanner.trim() || null,
              defaultAvatar: tplAvatar.trim() || null,
              targetTagId: tplTagId,
            }),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Falha ao atualizar template");
        setOriginalTagId(tplTagId);
        notify("ok", `Template "${tplName.trim()}" atualizado!`);
      } else {
        // Cria novo template vinculado à Tag escolhida
        const res = await fetch(`/api/cards/tags/${tplTagId}/templates`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: tplName.trim(),
            fields: tplFields,
            defaultBanner: tplBanner.trim() || null,
            defaultAvatar: tplAvatar.trim() || null,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Falha ao criar template");
        setSelectedTemplateId(data.template.id);
        setOriginalTagId(tplTagId);
        notify("ok", `Template "${tplName.trim()}" criado e vinculado à tag!`);
      }

      await refreshTags();
    } catch (err: any) {
      notify("err", err.message);
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (tagId: string, templateId: string, name: string) => {
    if (!confirm(`Excluir permanentemente o template "${name}"?`)) return;
    try {
      const res = await fetch(`/api/cards/tags/${tagId}/templates/${templateId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Erro ao excluir template");
      if (selectedTemplateId === templateId) {
        handleStartNewTemplate();
      }
      await refreshTags();
      notify("ok", `Template "${name}" removido.`);
    } catch (err: any) {
      notify("err", err.message);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#090b10]">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl border text-xs font-semibold shadow-2xl ${
            toast.type === "ok"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
              : "bg-rose-950/90 border-rose-500/40 text-rose-200"
          }`}
        >
          {toast.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Cabeçalho */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
              <LayoutTemplate className="h-6 w-6 text-rose-400" />
              Gerenciador de Templates de Cards ({projectName})
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Crie, edite e organize os modelos de propriedades dos seus cards e vincule cada template à sua Tag respectiva.
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => handleStartNewTemplate()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs transition shadow-lg shadow-amber-950/40"
            >
              <Plus className="h-4 w-4" />
              Novo Template
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* COLUNA ESQUERDA: TAGS + LISTA DE TEMPLATES */}
          <aside className="lg:col-span-5 space-y-5">
            {/* Filtro / Criação rápida de Tag */}
            <div className="rounded-2xl border border-slate-800 bg-[#12151e] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5 text-amber-400" />
                  Tags do Projeto ({tags.length})
                </span>
                <button
                  type="button"
                  onClick={() => setFilterTagId("all")}
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-md transition ${
                    filterTagId === "all"
                      ? "bg-amber-500/20 text-amber-300"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Ver Todos ({tags.reduce((acc, t) => acc + (t.templates?.length || 0), 0)})
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => {
                  const active = filterTagId === tag.id;
                  const count = tag.templates?.length || 0;
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setFilterTagId(active ? "all" : tag.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                        active ? "ring-2 ring-amber-400/50" : "opacity-85 hover:opacity-100"
                      }`}
                      style={{
                        backgroundColor: `${tag.color}15`,
                        borderColor: `${tag.color}45`,
                        color: tag.color,
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tag.color }}
                      />
                      <span>{tag.name}</span>
                      <span className="text-[10px] opacity-75">({count})</span>
                    </button>
                  );
                })}
              </div>

              {canEdit && (
                <form onSubmit={handleCreateTag} className="pt-2 border-t border-slate-800/80 flex items-center gap-2">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="Nova Tag (ex: Feitiço, Nave)..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#181c28] border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-500"
                  />
                  <div className="flex items-center gap-1">
                    {TAG_COLOR_PRESETS.slice(0, 4).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewTagColor(c)}
                        className={`h-5 w-5 rounded-full border-2 ${
                          newTagColor === c ? "border-white scale-110" : "border-transparent"
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={creatingTag || !newTagName.trim()}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 disabled:opacity-40"
                  >
                    + Tag
                  </button>
                </form>
              )}
            </div>

            {/* Lista de Templates */}
            <div className="rounded-2xl border border-slate-800 bg-[#12151e] p-4 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5 mb-1">
                <Layers className="h-3.5 w-3.5 text-sky-400" />
                Templates Cadastrados ({allTemplates.length})
              </div>

              {allTemplates.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                  Nenhum template encontrado para este filtro. Crie um template ao lado!
                </div>
              ) : (
                <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                  {allTemplates.map(({ tag, template }) => {
                    const isSelected = selectedTemplateId === template.id;
                    const fieldsCount = parseTemplateFields(template.fields).length;
                    return (
                      <div
                        key={template.id}
                        onClick={() => handleSelectTemplate(tag, template)}
                        className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between gap-2 ${
                          isSelected
                            ? "border-amber-500 bg-amber-500/10"
                            : "border-slate-800 bg-[#181c28]/80 hover:border-slate-700"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {template.name}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-full font-semibold border"
                              style={{
                                backgroundColor: `${tag.color}15`,
                                borderColor: `${tag.color}40`,
                                color: tag.color,
                              }}
                            >
                              {tag.name}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {fieldsCount} {fieldsCount === 1 ? "campo" : "campos"}
                            </span>
                          </div>
                        </div>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTemplate(tag.id, template.id, template.name);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 shrink-0"
                            title="Excluir Template"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          {/* COLUNA DIREITA: EDITOR VISUAL DE TEMPLATE E VÍNCULO COM TAG */}
          <section className="lg:col-span-7">
            <form
              onSubmit={handleSaveTemplate}
              className="rounded-2xl border border-slate-800 bg-[#12151e] p-6 space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  {selectedTemplateId ? `Editando Template: ${tplName}` : "Criar Novo Template"}
                </h2>
                {selectedTemplateId && (
                  <button
                    type="button"
                    onClick={() => handleStartNewTemplate()}
                    className="text-xs text-slate-400 hover:text-white underline"
                  >
                    + Criar outro do zero
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Nome do Template *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!canEdit}
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="Ex: Ficha de NPC, Cidade Portuária..."
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Tag Vinculada *
                  </label>
                  <select
                    required
                    disabled={!canEdit}
                    value={tplTagId}
                    onChange={(e) => setTplTagId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-sm text-white outline-none focus:border-amber-500"
                  >
                    <option value="">Selecione uma tag...</option>
                    {tags.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Banner Padrão (URL Opcional)
                  </label>
                  <input
                    type="url"
                    disabled={!canEdit}
                    value={tplBanner}
                    onChange={(e) => setTplBanner(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-xs text-white outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    Avatar Padrão (URL Opcional)
                  </label>
                  <input
                    type="url"
                    disabled={!canEdit}
                    value={tplAvatar}
                    onChange={(e) => setTplAvatar(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg bg-[#181c28] border border-slate-700 text-xs text-white outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Campos do Template */}
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Propriedades / Campos do Contexto ({tplFields.length})
                  </span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setFieldToEdit(null);
                        setFieldModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Adicionar Campo
                    </button>
                  )}
                </div>

                {tplFields.length === 0 ? (
                  <div className="p-6 border-2 border-dashed border-slate-800 rounded-xl text-center text-xs text-slate-500">
                    Nenhum campo adicionado ainda. Clique em <strong>Adicionar Campo</strong> para montar a estrutura deste template.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {tplFields.map((field, index) => (
                      <div
                        key={field.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#181c28] border border-slate-800"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {field.label}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            tipo: {field.type} • largura: {field.width || "1/2"} • linhas:{" "}
                            {field.rowSpan || 1}
                          </div>
                        </div>

                        {canEdit && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => moveField(index, -1)}
                              disabled={index === 0}
                              className="p-1.5 rounded bg-slate-900 text-slate-400 hover:text-white disabled:opacity-30"
                              title="Mover para cima"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveField(index, 1)}
                              disabled={index === tplFields.length - 1}
                              className="p-1.5 rounded bg-slate-900 text-slate-400 hover:text-white disabled:opacity-30"
                              title="Mover para baixo"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setFieldToEdit(field);
                                setFieldModalOpen(true);
                              }}
                              className="p-1.5 rounded bg-slate-900 text-amber-300 hover:bg-slate-800"
                              title="Editar Campo"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTplFields((prev) => prev.filter((f) => f.id !== field.id))
                              }
                              className="p-1.5 rounded bg-slate-900 text-rose-400 hover:bg-rose-950/50"
                              title="Remover Campo"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {canEdit && (
                <div className="flex justify-end pt-3 border-t border-slate-800">
                  <button
                    type="submit"
                    disabled={savingTpl}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {savingTpl
                      ? "Salvando Template..."
                      : selectedTemplateId
                      ? "Salvar Alterações do Template"
                      : "Criar e Vincular Template"}
                  </button>
                </div>
              )}
            </form>
          </section>
        </div>
      </div>

      <AddFieldModal
        isOpen={fieldModalOpen}
        fieldToEdit={fieldToEdit}
        onClose={() => {
          setFieldModalOpen(false);
          setFieldToEdit(null);
        }}
        onSave={handleSaveField}
      />
    </div>
  );
}
