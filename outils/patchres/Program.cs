using Mono.Cecil;
using Mono.Cecil.Cil;

// Usage: patchres <in.dll> <resourcesDir|-> <out.dll> [--ldstr <oldTextFile> <newTextFile>]... [--rgb <type> <method> <k> <r> <g> <b>]...
//  - replaces/adds embedded resources named after the relative paths under resourcesDir (forward slashes)
//  - replaces string literals (ldstr) whose value equals the content of <oldTextFile>
if (args[0] == "--verify") return Verify.Run(args[1], args[2]);
// patchres --dump <in.dll> [full] : liste les méthodes qui touchent aux couleurs / au rendu des menus (aide à l'analyse)
if (args[0] == "--dump")
{
    var dumped = ModuleDefinition.ReadModule(args[1]);
    if (args.Length > 3) // patchres --dump <dll> full <partie du nom de type> : IL complet des types correspondants
    {
        foreach (var t in dumped.GetTypes().Where(t => t.FullName.Contains(args[3])))
            foreach (var me in t.Methods.Where(x => x.HasBody))
            {
                Console.WriteLine($"=== {t.FullName}::{me.Name}");
                foreach (var i in me.Body.Instructions) Console.WriteLine("  " + i);
            }
        return 0;
    }
    foreach (var t in dumped.GetTypes())
        foreach (var me in t.Methods.Where(x => x.HasBody))
        {
            var hits = me.Body.Instructions.Where(i => i.Operand is MemberReference r && (r.Name.Contains("Color") || r.Name.Contains("Renderer") || r.Name.Contains("Theme") || r.DeclaringType?.Name.Contains("ColorTable") == true)).ToList();
            if (hits.Count == 0) continue;
            Console.WriteLine($"=== {t.FullName}::{me.Name}  ({hits.Count} hits, {me.Body.Instructions.Count} instr)");
            if (args.Length > 2 && args[2] == "full") foreach (var i in me.Body.Instructions) Console.WriteLine("  " + i);
        }
    return 0;
}
var input = args[0];
var dir = args[1] == "-" ? null : Path.GetFullPath(args[1]);
var output = args[2];

var module = ModuleDefinition.ReadModule(input, new ReaderParameters { AssemblyResolver = new DefaultAssemblyResolver() });
Console.WriteLine($"module attributes: {module.Attributes} | resources: {module.Resources.Count}");

if (dir is not null)
    foreach (var file in Directory.EnumerateFiles(dir, "*", SearchOption.AllDirectories).OrderBy(f => f, StringComparer.Ordinal))
    {
        var name = Path.GetRelativePath(dir, file).Replace('\\', '/');
        var bytes = File.ReadAllBytes(file);
        var existing = module.Resources.FirstOrDefault(r => r.Name == name);
        var attrs = existing?.Attributes ?? ManifestResourceAttributes.Public;
        int index = existing is null ? module.Resources.Count : module.Resources.IndexOf(existing);
        if (existing is not null) module.Resources.RemoveAt(index);
        module.Resources.Insert(index, new EmbeddedResource(name, attrs, bytes));
        Console.WriteLine($"{(existing is null ? "added   " : "replaced")} {name} ({bytes.Length} bytes)");
    }

for (int i = 3; i < args.Length;)
{
    if (args[i] == "--ldstr")
    {
        var oldText = File.ReadAllText(args[i + 1]);
        var newText = File.ReadAllText(args[i + 2]);
        int count = 0;
        foreach (var type in module.GetTypes())
            foreach (var method in type.Methods.Where(m => m.HasBody))
                foreach (var instr in method.Body.Instructions)
                    if (instr.OpCode == OpCodes.Ldstr && (string)instr.Operand == oldText) { instr.Operand = newText; count++; }
        Console.WriteLine($"ldstr replaced {count}x ({oldText.Length} -> {newText.Length} chars)");
        if (count == 0) throw new InvalidOperationException("string literal not found: " + args[i + 1]);
        i += 3;
    }
    else if (args[i] == "--rgb") // --rgb <type complet> <méthode> <k> <r> <g> <b> : change le k-ième Color.FromArgb(r,g,b) d'une méthode
    {
        var typeName = args[i + 1];
        var methodName = args[i + 2];
        int k = int.Parse(args[i + 3]);
        int[] rgb = { int.Parse(args[i + 4]), int.Parse(args[i + 5]), int.Parse(args[i + 6]) };
        var target = module.GetTypes().Single(t => t.FullName == typeName).Methods.Single(m => m.Name == methodName);
        var code = target.Body.Instructions;
        int seen = 0;
        bool done = false;
        for (int n = 3; n < code.Count && !done; n++)
        {
            if (code[n].OpCode != OpCodes.Call || code[n].Operand is not MethodReference mr || mr.Name != "FromArgb" || mr.Parameters.Count != 3 || seen++ != k) continue;
            for (int c = 0; c < 3; c++)
            {
                var load = code[n - 3 + c];
                if (!load.OpCode.Name.StartsWith("ldc.i4")) throw new InvalidOperationException("unexpected IL before FromArgb");
                load.OpCode = OpCodes.Ldc_I4;
                load.Operand = rgb[c];
            }
            done = true;
        }
        if (!done) throw new InvalidOperationException($"FromArgb #{k} not found in {typeName}::{methodName}");
        Console.WriteLine($"rgb {typeName}::{methodName}[{k}] -> {rgb[0]},{rgb[1]},{rgb[2]}");
        i += 7;
    }
    else throw new ArgumentException("unknown option " + args[i]);
}

module.Write(output);
Console.WriteLine($"wrote {output} ({new FileInfo(output).Length} bytes)");

return 0;
