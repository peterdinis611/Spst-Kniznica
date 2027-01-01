using System.Security.Cryptography;
using System.Text;

namespace SpstKniznica.Common.FakeData;

public static class DemoDataGuids
{
    /// <summary>Shared namespace with <c>expand-library-data.py</c> (v5).</summary>
    public static readonly Guid NamespaceId = Guid.Parse("7c2a91e4-0b55-4d18-9f3a-6e8c1b4d2a70");

    public static Guid For(string kind, string key) =>
        CreateUuidV5(NamespaceId, $"spst-bogus-{kind}:{key}");

    private static Guid CreateUuidV5(Guid namespaceId, string name)
    {
        var namespaceBytes = namespaceId.ToByteArray();
        SwapGuidByteOrder(namespaceBytes);

        var nameBytes = Encoding.UTF8.GetBytes(name);
        var hash = SHA1.HashData(namespaceBytes.Concat(nameBytes).ToArray());

        var bytes = new byte[16];
        Array.Copy(hash, bytes, 16);
        bytes[6] = (byte)((bytes[6] & 0x0F) | 0x50);
        bytes[8] = (byte)((bytes[8] & 0x3F) | 0x80);
        SwapGuidByteOrder(bytes);
        return new Guid(bytes);
    }

    private static void SwapGuidByteOrder(byte[] guid)
    {
        (guid[0], guid[3]) = (guid[3], guid[0]);
        (guid[1], guid[2]) = (guid[2], guid[1]);
        (guid[4], guid[5]) = (guid[5], guid[4]);
    }
}