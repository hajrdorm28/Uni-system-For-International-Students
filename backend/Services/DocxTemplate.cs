using System.IO.Compression;
using System.Text;
using System.Text.RegularExpressions;
using System.Xml;
using System.Xml.Linq;

namespace IsusApi.Services;

/// <summary>
/// Fills {{placeholders}} inside a Word (.docx) file without any extra NuGet package (a .docx is a zip of XML parts).
/// Word often splits one placeholder over several runs ("{{stu" + "dent_name}}"); this works on whole paragraphs so
/// that still matches, and keeps the formatting of the run where the placeholder starts.
/// </summary>
public static class DocxTemplate
{
    static readonly XNamespace W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    static readonly Regex Part = new(@"^word/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$", RegexOptions.IgnoreCase | RegexOptions.Compiled);
    static readonly Regex Placeholder = new(@"\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}", RegexOptions.Compiled);
    const long MaxPartBytes = 20 * 1024 * 1024;     // guards against zip bombs

    /// <summary>True when the bytes are a zip that contains word/document.xml (a real .docx).</summary>
    public static bool LooksLikeDocx(byte[] data)
    {
        try
        {
            using var zip = new ZipArchive(new MemoryStream(data, writable: false), ZipArchiveMode.Read);
            return zip.GetEntry("word/document.xml") != null;
        }
        catch (InvalidDataException) { return false; }
    }

    /// <summary>Returns the placeholders used in the file: Found = all (lower case, distinct), Unknown = not in <paramref name="known"/>.</summary>
    public static (List<string> Found, List<string> Unknown) Inspect(byte[] docx, ISet<string> known)
    {
        var found = new List<string>();
        using var src = new ZipArchive(new MemoryStream(docx, writable: false), ZipArchiveMode.Read);
        foreach (var entry in src.Entries.Where(e => Part.IsMatch(e.FullName)))
        {
            if (entry.Length > MaxPartBytes) throw new InvalidDataException("Document part is too large.");
            using var s = entry.Open();
            var xml = Load(s);
            foreach (var p in xml.Descendants(W + "p"))
            {
                var text = string.Concat(OwnTexts(p).Select(t => t.Value));
                foreach (Match m in Placeholder.Matches(text))
                {
                    var key = m.Groups[1].Value.ToLowerInvariant();
                    if (!found.Contains(key)) found.Add(key);
                }
            }
        }
        return (found, found.Where(k => !known.Contains(k)).ToList());
    }

    /// <summary>Returns a copy of the document with every known {{placeholder}} replaced. Unknown placeholders are left as typed.</summary>
    public static byte[] Fill(byte[] docx, IReadOnlyDictionary<string, string> values)
    {
        using var src = new ZipArchive(new MemoryStream(docx, writable: false), ZipArchiveMode.Read);
        using var output = new MemoryStream();
        using (var dst = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var entry in src.Entries)
            {
                if (entry.FullName.EndsWith('/')) continue;          // folder entries are not needed (Word refuses some files that have them)
                var target = dst.CreateEntry(entry.FullName, CompressionLevel.Optimal);
                using var outStream = target.Open();
                using var inStream = entry.Open();
                if (Part.IsMatch(entry.FullName))
                {
                    if (entry.Length > MaxPartBytes) throw new InvalidDataException("Document part is too large.");
                    var xml = Load(inStream);
                    foreach (var p in xml.Descendants(W + "p").ToList()) ReplaceInParagraph(p, values);
                    Save(xml, outStream);
                }
                else inStream.CopyTo(outStream);
            }
        }
        return output.ToArray();
    }

    /// <summary>The w:t elements that belong to this paragraph itself (not to a nested paragraph, e.g. inside a text box).</summary>
    static List<XElement> OwnTexts(XElement p) =>
        p.Descendants(W + "t").Where(t => ReferenceEquals(t.Ancestors(W + "p").First(), p)).ToList();

    static void ReplaceInParagraph(XElement p, IReadOnlyDictionary<string, string> values)
    {
        var ts = OwnTexts(p);
        if (ts.Count == 0) return;
        var texts = ts.Select(t => t.Value).ToArray();
        var lens = texts.Select(x => x.Length).ToArray();
        var starts = new int[ts.Count];
        for (var i = 1; i < ts.Count; i++) starts[i] = starts[i - 1] + lens[i - 1];
        var full = string.Concat(texts);
        if (!full.Contains("{{")) return;

        var matches = Placeholder.Matches(full).Cast<Match>().ToList();
        var changed = new HashSet<int>();
        for (var mi = matches.Count - 1; mi >= 0; mi--)          // last to first so earlier offsets stay valid
        {
            var m = matches[mi];
            if (!values.TryGetValue(m.Groups[1].Value, out var value)) continue;
            int ms = m.Index, me = m.Index + m.Length;
            var placed = false;
            for (var i = 0; i < ts.Count; i++)
            {
                int s = starts[i], e = s + lens[i];
                if (e <= ms || s >= me) continue;
                int a = Math.Max(ms, s) - s, b = Math.Min(me, e) - s;
                texts[i] = texts[i][..a] + (placed ? "" : value) + texts[i][b..];
                placed = true;
                changed.Add(i);
            }
        }
        foreach (var i in changed)
        {
            ts[i].Value = texts[i];
            ts[i].SetAttributeValue(XNamespace.Xml + "space", "preserve");
        }
    }

    static XDocument Load(Stream s)
    {
        using var r = XmlReader.Create(s, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null });
        return XDocument.Load(r, LoadOptions.PreserveWhitespace);
    }

    static void Save(XDocument doc, Stream to)
    {
        using var w = XmlWriter.Create(to, new XmlWriterSettings { Encoding = new UTF8Encoding(false) });
        doc.Save(w);
    }
}
