import fs from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import Link from "next/link";

// Policy documents live verbatim in src/content/policies/<slug>.md (the
// approved legal text, word for word). This renders the small Markdown subset
// they use: "#"/"##" headings, paragraphs, "-" and "1." lists, pipe tables,
// **bold** and [links](url). Nothing in the text is rewritten.

export const POLICY_SLUGS = [
  "terms",
  "shipping",
  "returns",
  "payment",
  "privacy",
  "cookies",
  "legal-notice",
  "acceptable-use",
  "steam-trading-safety",
] as const;

export type PolicySlug = (typeof POLICY_SLUGS)[number];

export interface PolicyDoc {
  title: string;
  body: ReactNode;
}

export function loadPolicy(slug: PolicySlug): PolicyDoc {
  const file = path.join(process.cwd(), "src", "content", "policies", `${slug}.md`);
  const source = fs.readFileSync(file, "utf8");
  const lines = source.split(/\r?\n/);
  const titleIdx = lines.findIndex((l) => l.startsWith("# "));
  const title = titleIdx >= 0 ? lines[titleIdx].slice(2).trim() : slug;
  const rest = titleIdx >= 0 ? lines.slice(titleIdx + 1) : lines;
  return { title, body: renderBlocks(rest) };
}

function renderBlocks(lines: string[]): ReactNode[] {
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.startsWith("## ")) {
      out.push(<h2 key={key++}>{renderInline(line.slice(3).trim())}</h2>);
      i++;
      continue;
    }

    if (line.startsWith("### ")) {
      out.push(<h3 key={key++}>{renderInline(line.slice(4).trim())}</h3>);
      i++;
      continue;
    }

    if (line.trim() === "---") {
      out.push(<hr key={key++} />);
      i++;
      continue;
    }

    if (line.startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++]);
      out.push(renderTable(rows, key++));
      continue;
    }

    if (/^- /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^- /.test(lines[i])) items.push(lines[i++].slice(2));
      out.push(
        <ul key={key++}>
          {items.map((it, n) => (
            <li key={n}>{renderInline(it)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+\. /.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) items.push(lines[i++].replace(/^\d+\. /, ""));
      out.push(
        <ol key={key++}>
          {items.map((it, n) => (
            <li key={n}>{renderInline(it)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph: consecutive non-empty lines that start no other block.
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{2,3} |\||- |\d+\. |---$)/.test(lines[i])
    ) {
      para.push(lines[i++]);
    }
    out.push(<p key={key++}>{renderInline(para.join(" "))}</p>);
  }

  return out;
}

function splitRow(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

function renderTable(rows: string[], key: number): ReactNode {
  const [head, sep, ...body] = rows;
  const hasHeader = sep !== undefined && /^\|?\s*:?-{3,}/.test(sep.trim());
  const headerCells = hasHeader ? splitRow(head) : null;
  const bodyRows = hasHeader ? body : rows;
  return (
    <table key={key}>
      {headerCells && (
        <thead>
          <tr>
            {headerCells.map((c, n) => (
              <th key={n}>{renderInline(c)}</th>
            ))}
          </tr>
        </thead>
      )}
      <tbody>
        {bodyRows.map((r, rn) => (
          <tr key={rn}>
            {splitRow(r).map((c, n) => (
              <td key={n}>{renderInline(c)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Inline: [text](href) and **bold** (which may contain links).
function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      out.push(<strong key={key++}>{renderInline(m[1])}</strong>);
    } else {
      out.push(renderLink(m[2], m[3], key++));
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function renderLink(label: string, href: string, key: number): ReactNode {
  if (href.startsWith("/")) {
    return (
      <Link key={key} href={href}>
        {label}
      </Link>
    );
  }
  if (href.startsWith("mailto:")) {
    return (
      <a key={key} href={href}>
        {label}
      </a>
    );
  }
  return (
    <a key={key} href={href} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
}
