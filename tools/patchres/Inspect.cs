using System.Text.Encodings.Web;
using System.Text.Json;
using Mono.Cecil;
using Mono.Cecil.Cil;

static class Inspect
{
    static readonly JsonSerializerOptions Readable = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    static IEnumerable<(string Name, MethodDefinition Method)> Methods(string file) =>
        ModuleDefinition.ReadModule(file).GetTypes().SelectMany(t => t.Methods.Where(m => m.HasBody).Select(m => ($"{t.FullName}::{m.Name}", m)));

    public static int Strings(string file)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        foreach (var (name, method) in Methods(file))
            foreach (var literal in method.Body.Instructions.Where(i => i.OpCode == OpCodes.Ldstr))
                Console.WriteLine($"{name}\t{JsonSerializer.Serialize((string)literal.Operand, Readable)}");
        return 0;
    }

    public static int Dump(string file, string typePart)
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        foreach (var (name, method) in Methods(file).Where(m => m.Name.Contains(typePart)))
        {
            Console.WriteLine("=== " + name);
            foreach (var instruction in method.Body.Instructions) Console.WriteLine("  " + instruction);
        }
        return 0;
    }
}
