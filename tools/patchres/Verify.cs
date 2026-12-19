using Mono.Cecil;
using Mono.Cecil.Cil;

static class Verify
{
    static string Dump(Instruction i) => i.Operand switch
    {
        null => i.OpCode.Name,
        Instruction t => $"{i.OpCode.Name} IL_{t.Offset:x}",
        Instruction[] ts => $"{i.OpCode.Name} [{string.Join(",", ts.Select(t => t.Offset.ToString("x")))}]",
        string s => $"{i.OpCode.Name} \"{s}\"",
        _ => $"{i.OpCode.Name} {i.Operand}"
    };

    public static int Run(string a, string b)
    {
        var ma = ModuleDefinition.ReadModule(a); var mb = ModuleDefinition.ReadModule(b);
        var ta = ma.GetTypes().ToDictionary(t => t.FullName); var tb = mb.GetTypes().ToDictionary(t => t.FullName);
        Console.WriteLine($"types: {ta.Count} vs {tb.Count}; only-in-A: {ta.Keys.Except(tb.Keys).Count()}, only-in-B: {tb.Keys.Except(ta.Keys).Count()}");
        int methods = 0, same = 0, differ = 0, pinvoke = 0; var diffs = new List<string>();
        foreach (var (name, t) in ta)
        {
            if (!tb.TryGetValue(name, out var u)) continue;
            foreach (var m in t.Methods)
            {
                methods++;
                var n = u.Methods.FirstOrDefault(x => x.FullName == m.FullName);
                if (n is null) { differ++; diffs.Add("missing " + m.FullName); continue; }
                if (m.IsPInvokeImpl) { pinvoke++; if (m.PInvokeInfo?.Module.Name != n.PInvokeInfo?.Module.Name || m.PInvokeInfo?.EntryPoint != n.PInvokeInfo?.EntryPoint) { differ++; diffs.Add("pinvoke " + m.FullName); } continue; }
                if (!m.HasBody && !n.HasBody) { same++; continue; }
                var da = m.Body.Instructions.Select(Dump).ToList(); var db = n.Body.Instructions.Select(Dump).ToList();
                if (da.SequenceEqual(db) && m.Body.ExceptionHandlers.Count == n.Body.ExceptionHandlers.Count) same++;
                else { differ++; diffs.Add(m.FullName); }
            }
        }
        Console.WriteLine($"methods: {methods}, identical: {same}, p/invoke: {pinvoke}, different: {differ}");
        foreach (var d in diffs.Take(10)) Console.WriteLine("  DIFF " + d);
        var ra = ma.Resources.Select(r => r.Name).ToHashSet(); var rb = mb.Resources.Select(r => r.Name).ToHashSet();
        Console.WriteLine($"resources: {ra.Count} vs {rb.Count}; names equal: {ra.SetEquals(rb)}");
        return differ;
    }
}
