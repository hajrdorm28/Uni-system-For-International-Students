using System.Globalization;

namespace IsusApi.Services;

/// <summary>Writes an amount in Arabic words for the bank letter, e.g. 1200 => "ألف ومائتان".</summary>
public static class ArabicNumber
{
    static readonly string[] Ones =
    {
        "صفر", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة",
        "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"
    };
    static readonly string[] Tens = { "", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون" };
    static readonly string[] Hundreds = { "", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة" };

    /// <summary>1..999 in words.</summary>
    static string Under1000(int n)
    {
        var parts = new List<string>();
        if (n >= 100) parts.Add(Hundreds[n / 100]);
        var r = n % 100;
        if (r > 0) parts.Add(r < 20 ? Ones[r] : (r % 10 == 0 ? Tens[r / 10] : Ones[r % 10] + " و" + Tens[r / 10]));
        return string.Join(" و", parts);
    }

    /// <summary>"ألف", "ألفان", "ثلاثة آلاف", "أحد عشر ألفاً", "مائة ألف" ... (same rules for millions).</summary>
    static string Scaled(int count, string one, string two, string few, string many)
    {
        if (count == 1) return one;
        if (count == 2) return two;
        var r = count % 100;
        return Under1000(count) + " " + (r >= 3 && r <= 10 ? few : many);
    }

    public static string Words(long n)
    {
        if (n <= 0) return Ones[0];
        var parts = new List<string>();
        var millions = (int)(n / 1_000_000); n %= 1_000_000;
        var thousands = (int)(n / 1000); n %= 1000;
        if (millions > 0) parts.Add(Scaled(millions, "مليون", "مليونان", "ملايين", "مليوناً"));
        if (thousands > 0) parts.Add(Scaled(thousands, "ألف", "ألفان", "آلاف", "ألفاً"));
        if (n > 0) parts.Add(Under1000((int)n));
        return string.Join(" و", parts);
    }

    /// <summary>Amount with optional cents: 1200.50 => "ألف ومائتان وخمسون سنتاً".</summary>
    public static string Amount(decimal amount)
    {
        var whole = (long)Math.Truncate(amount);
        var cents = (int)Math.Round((amount - whole) * 100, MidpointRounding.AwayFromZero);
        var text = Words(whole);
        return cents > 0 ? text + " و" + Under1000(cents) + " سنتاً" : text;
    }
}
