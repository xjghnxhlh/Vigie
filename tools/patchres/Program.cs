using System.Text.Json;
using Mono.Cecil;
using Mono.Cecil.Cil;

// Patches a compiled .NET assembly without recompiling it.
//
//   patchres <in.dll> <resourcesDir|-> <out.dll> [options]
//       Replaces (or adds) the embedded resources found under resourcesDir, then applies the options:
//         --page <type> <method> <file.html>     HTML template of a method; "{{host}}" marks the runtime value
//         --rgb <type> <method> <k> <r> <g> <b>  k-th Color.FromArgb(r, g, b) call of a method
//         --strings <map.json>                   string literals, see ReplaceStrings
//         --version <x.y.z>                      assembly version
//   patchres --verify <a.dll> <b.dll>            compares the code of two assemblies, method by method
//   patchres --strings-of <in.dll>               lists every string literal and where it is used
//   patchres --dump <in.dll> <type name part>    prints the IL of the matching types
if (args.Length >= 3 && args[0] == "--verify") return Verify.Run(args[1], args[2]);
if (args.Length >= 2 && args[0] == "--strings-of") return Inspect.Strings(args[1]);
if (args.Length >= 3 && args[0] == "--dump") return Inspect.Dump(args[1], args[2]);
if (args.Length < 3)
{
    Console.Error.WriteLine("usage: patchres <in.dll> <resourcesDir|-> <out.dll> [--page ...] [--rgb ...] [--strings ...] [--version ...]");
    return 2;
}

var output = args[2];
var module = ModuleDefinition.ReadModule(args[0], new ReaderParameters { AssemblyResolver = new DefaultAssemblyResolver() });

if (args[1] != "-") ReplaceResources(Path.GetFullPath(args[1]));
for (int i = 3; i < args.Length;)
{
    switch (args[i])
    {
        case "--page": ReplacePage(args[i + 1], args[i + 2], args[i + 3]); i += 4; break;
        case "--rgb": ReplaceColor(args[i + 1], args[i + 2], int.Parse(args[i + 3]), args[(i + 4)..(i + 7)].Select(int.Parse).ToArray()); i += 7; break;
        case "--strings": ReplaceStrings(args[i + 1]); i += 2; break;
        case "--version": SetVersion(args[i + 1]); i += 2; break;
        default: throw new ArgumentException("unknown option " + args[i]);
    }
}

module.Write(output);
Console.WriteLine($"wrote {output} ({new FileInfo(output).Length} bytes)");
return 0;

MethodDefinition Method(string type, string name) =>
    module.GetTypes().Single(t => t.FullName == type).Methods.Single(m => m.Name == name);

// Resources are named after their path relative to the folder, with forward slashes.
void ReplaceResources(string dir)
{
    foreach (var file in Directory.EnumerateFiles(dir, "*", SearchOption.AllDirectories).OrderBy(f => f, StringComparer.Ordinal))
    {
        var name = Path.GetRelativePath(dir, file).Replace('\\', '/');
        var bytes = File.ReadAllBytes(file);
        var existing = module.Resources.FirstOrDefault(r => r.Name == name);
        int index = existing is null ? module.Resources.Count : module.Resources.IndexOf(existing);
        if (existing is not null) module.Resources.RemoveAt(index);
        module.Resources.Insert(index, new EmbeddedResource(name, existing?.Attributes ?? ManifestResourceAttributes.Public, bytes));
        Console.WriteLine($"{(existing is null ? "added   " : "replaced")} {name} ({bytes.Length} bytes)");
    }
}

// The page is concatenated at run time as: before + host + after.
void ReplacePage(string type, string name, string file)
{
    var parts = File.ReadAllText(file).Replace("\r\n", "\n").Split("{{host}}");
    if (parts.Length != 2) throw new InvalidOperationException("the page must contain {{host}} exactly once");
    var literals = Method(type, name).Body.Instructions.Where(x => x.OpCode == OpCodes.Ldstr).ToList();
    int start = literals.FindIndex(x => ((string)x.Operand).StartsWith("<!DOCTYPE html>"));
    if (start < 0 || start + 1 >= literals.Count) throw new InvalidOperationException($"no HTML page in {type}::{name}");
    literals[start].Operand = parts[0];
    literals[start + 1].Operand = parts[1];
    Console.WriteLine($"page     {type}::{name} ({parts[0].Length + parts[1].Length} chars)");
}

void ReplaceColor(string type, string name, int k, int[] rgb)
{
    var code = Method(type, name).Body.Instructions;
    var call = code.Where(x => x.OpCode == OpCodes.Call && x.Operand is MethodReference { Name: "FromArgb", Parameters.Count: 3 }).ElementAtOrDefault(k)
        ?? throw new InvalidOperationException($"FromArgb #{k} not found in {type}::{name}");
    int at = code.IndexOf(call);
    for (int c = 0; c < 3; c++)
    {
        var load = code[at - 3 + c];
        if (!load.OpCode.Name.StartsWith("ldc.i4")) throw new InvalidOperationException("unexpected IL before FromArgb");
        load.OpCode = OpCodes.Ldc_I4;
        load.Operand = rgb[c];
    }
    Console.WriteLine($"color    {type}::{name}[{k}] -> {string.Join(",", rgb)}");
}

// { "": { "old": "new" }, "Namespace.Type": { "old": "new" } }
// A named section only applies to that type (nested types included) and wins over the "" section.
// Every entry must match at least once, so a stale map fails loudly.
void ReplaceStrings(string file)
{
    var map = JsonSerializer.Deserialize<Dictionary<string, Dictionary<string, string>>>(File.ReadAllText(file))!;
    var unused = map.SelectMany(s => s.Value.Keys.Select(k => (s.Key, k))).ToHashSet();
    int count = 0;
    foreach (var type in module.GetTypes())
    {
        var scopes = map.Keys.Where(k => k != "" && (type.FullName == k || type.FullName.StartsWith(k + "/"))).OrderByDescending(k => k.Length).Append("").ToList();
        foreach (var instruction in type.Methods.Where(m => m.HasBody).SelectMany(m => m.Body.Instructions).Where(x => x.OpCode == OpCodes.Ldstr))
        {
            var text = (string)instruction.Operand;
            var scope = scopes.FirstOrDefault(s => map.TryGetValue(s, out var section) && section.ContainsKey(text));
            if (scope is null) continue;
            instruction.Operand = map[scope][text];
            unused.Remove((scope, text));
            count++;
        }
    }
    if (unused.Count > 0) throw new InvalidOperationException("strings not found: " + string.Join(" | ", unused.Select(u => $"[{u.Key}] {u.k}")));
    Console.WriteLine($"strings  {count} replaced");
}

void SetVersion(string text)
{
    var version = Version.Parse(text);
    module.Assembly.Name.Version = new Version(version.Major, version.Minor, version.Build, 0);
    foreach (var attribute in module.Assembly.CustomAttributes)
    {
        var value = attribute.AttributeType.Name switch
        {
            "AssemblyFileVersionAttribute" => text + ".0",
            "AssemblyInformationalVersionAttribute" => text,
            _ => null
        };
        if (value is not null) attribute.ConstructorArguments[0] = new CustomAttributeArgument(module.TypeSystem.String, value);
    }
    Console.WriteLine($"version  {text}");
}
