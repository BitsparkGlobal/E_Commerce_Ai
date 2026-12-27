'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraDocumentsPage() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [moduleCode, setModuleCode] = useState('M09');

  const { data } = useQuery({ queryKey: ['aura-docs'], queryFn: auraApi.listDocuments });
  const docs = data?.items ?? [];

  const ingest = useMutation({
    mutationFn: () =>
      auraApi.ingestDocument({
        title: title.trim(),
        filename: `${title.trim().toLowerCase().replace(/\s+/g, '_') || 'doc'}.md`,
        content_text: content,
        source_type: 'policy',
        module: moduleCode,
      }),
    onSuccess: () => {
      toast.success('Document indexed into Hybrid RAG.');
      setTitle('');
      setContent('');
      void qc.invalidateQueries({ queryKey: ['aura-docs'] });
    },
    onError: () => toast.error('Document ingestion failed.'),
  });

  const del = useMutation({
    mutationFn: (id: string) => auraApi.deleteDocument(id),
    onSuccess: () => {
      toast.success('Document removed from index.');
      void qc.invalidateQueries({ queryKey: ['aura-docs'] });
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Document Ingestion</h1>
        <p className="text-[13px] text-[#64748b]">Ingest business policies, SOPs, and product guides with checksum dedup and prompt-injection screening.</p>
      </div>
      <AuraSubNav />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim() && content.trim()) ingest.mutate();
        }}
        className="space-y-3 rounded-2xl border border-black/6 bg-white p-5 shadow-sm"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document title (e.g., Return Policy 2026)"
            className="rounded-xl border border-black/10 px-3 py-2 text-[13px] sm:col-span-2"
          />
          <input
            value={moduleCode}
            onChange={(e) => setModuleCode(e.target.value)}
            placeholder="Module (e.g., M09)"
            className="rounded-xl border border-black/10 px-3 py-2 text-[13px]"
          />
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          placeholder="Paste Markdown, plain text, or size-chart table content…"
          className="w-full rounded-xl border border-black/10 p-3 text-[13px]"
        />
        <button
          type="submit"
          disabled={ingest.isPending}
          className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12px] font-medium text-white disabled:opacity-50"
        >
          {ingest.isPending ? 'Indexing…' : 'Ingest & Index'}
        </button>
      </form>

      <div className="space-y-2">
        {docs.length === 0 ? (
          <div className="rounded-2xl border border-black/6 bg-white p-5 text-[13px] text-[#64748b]">
            No documents indexed yet.
          </div>
        ) : (
          docs.map((d) => (
            <div key={d.document_id} className="flex items-center justify-between gap-4 rounded-2xl border border-black/6 bg-white px-5 py-3.5 shadow-sm">
              <div>
                <p className="text-[14px] font-semibold text-[#17171a]">
                  {d.title} · v{d.version}
                  {d.untrusted_instruction_flagged ? (
                    <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                      Injection Flagged
                    </span>
                  ) : null}
                </p>
                <p className="text-[12px] text-[#64748b]">
                  {d.module} · {d.chunks} chunks · {d.checksum.slice(0, 12)}…
                </p>
              </div>
              <button
                type="button"
                onClick={() => del.mutate(d.document_id)}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#64748b] hover:bg-red-50 hover:text-red-600"
                aria-label={`Delete ${d.title}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
