/**
 * Mnemopi tab: the working and episodic rows this project recalls, newest first.
 * Read-only — editing a row would change what the agent recalls, and that stays
 * with the agent's own memory tools.
 */
import { AlertTriangle, Brain, ChevronDown } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { RpcMnemopiMemories, RpcMnemopiMemory } from "../../../shared/rpc-types";
import { describeError } from "../../lib/errors";
import { cx, formatTimeAgo } from "../../lib/format";
import { useT } from "../../lib/i18n";
import { useTabRpc } from "../../lib/tab-rpc";
import { Button, Spinner } from "../common";

const PAGE_SIZE = 50;

function Meta({ entry }: { entry: RpcMnemopiMemory }) {
	const t = useT();
	const when = formatTimeAgo(entry.timestamp);
	const parts = [
		t(entry.store === "working" ? "memory.mnemopi.working" : "memory.mnemopi.episodic"),
		entry.bank,
		when,
		entry.source,
		entry.importance !== undefined ? t("memory.mnemopi.importance", { value: entry.importance.toFixed(2) }) : undefined,
	].filter((part): part is string => Boolean(part));
	return <p className="truncate text-omp-xs text-(--omp-dim)">{parts.join(" · ")}</p>;
}

function MemoryRow({ entry }: { entry: RpcMnemopiMemory }) {
	const [open, setOpen] = useState(false);
	const long = entry.content.length > 280 || entry.content.includes("\n");
	return (
		<li className="border-b border-(--omp-border-muted) px-2 py-3 last:border-b-0">
			<Meta entry={entry} />
			<p className={cx("mt-1 text-omp-md leading-relaxed whitespace-pre-wrap text-(--omp-text)", !open && long && "line-clamp-4")}>
				{entry.content}
			</p>
			{long && (
				<button
					className="mt-1 inline-flex items-center gap-1 text-omp-xs text-(--omp-muted) hover:text-(--omp-text)"
					onClick={() => setOpen(value => !value)}
					type="button"
				>
					<ChevronDown className={cx("transition-transform", open && "rotate-180")} size={12} />
				</button>
			)}
		</li>
	);
}

export function MnemopiView({ cwd }: { cwd: string }) {
	const t = useT();
	const rpc = useTabRpc();
	const [pages, setPages] = useState<RpcMnemopiMemories[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	const load = useCallback(
		async (before?: string) => {
			setLoading(true);
			setError(null);
			try {
				const response = await rpc.listMnemopiMemories(cwd, PAGE_SIZE, before);
				if (!response.success) throw new Error(response.error);
				const page = response.data as RpcMnemopiMemories;
				setPages(current => (before ? [...current, page] : [page]));
			} catch (cause) {
				setError(describeError(cause));
			} finally {
				setLoading(false);
			}
		},
		[cwd, rpc],
	);

	useEffect(() => {
		setPages([]);
		void load();
	}, [load]);

	const entries = pages.flatMap(page => page.entries);
	const head = pages[0];
	const cursor = pages.at(-1)?.cursor;

	if (loading && pages.length === 0) {
		return (
			<div className="flex h-full items-center justify-center">
				<Spinner size="md" />
			</div>
		);
	}
	if (error && pages.length === 0) {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
				<AlertTriangle className="text-(--omp-warning)" size={20} />
				<p className="max-w-md text-omp-sm text-(--omp-muted)">{error}</p>
				<Button onClick={() => void load()} size="sm">
					{t("common.retry")}
				</Button>
			</div>
		);
	}
	if (!head || entries.length === 0) {
		return (
			<div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
				<Brain className="text-(--omp-dim)" size={22} strokeWidth={1.75} />
				<p className="text-omp-md font-medium text-(--omp-text)">{t("memory.mnemopi.empty")}</p>
				<p className="max-w-sm text-omp-sm text-(--omp-muted)">{t("memory.mnemopi.emptyHint")}</p>
			</div>
		);
	}

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-5">
			<div>
				<h2 className="text-omp-lg font-semibold text-(--omp-text)">{t("memory.mnemopi.title")}</h2>
				<p className="mt-1 text-omp-sm leading-relaxed text-(--omp-muted)">
					{t("memory.mnemopi.caption", { scoping: head.scoping, banks: head.banks.join(", ") })}
				</p>
			</div>
			<ul className="omp-card px-3">
				{entries.map(entry => (
					<MemoryRow entry={entry} key={`${entry.bank}:${entry.store}:${entry.id}`} />
				))}
			</ul>
			{cursor && (
				<div className="flex justify-center">
					<Button disabled={loading} onClick={() => void load(cursor)} size="sm" variant="secondary">
						{loading ? <Spinner size="sm" /> : t("memory.mnemopi.more")}
					</Button>
				</div>
			)}
			{error && <p className="text-center text-omp-sm text-(--omp-warning)">{error}</p>}
		</div>
	);
}
