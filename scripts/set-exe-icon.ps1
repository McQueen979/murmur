param(
  [Parameter(Mandatory = $true)][string]$ExePath,
  [string]$IconPath
)

$ErrorActionPreference = "Stop"

if (-not $IconPath) {
  $IconPath = Join-Path $PSScriptRoot "..\assets\murmur.ico"
}

$exe = (Resolve-Path -LiteralPath $ExePath).Path
$icon = (Resolve-Path -LiteralPath $IconPath).Path

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;

public static class ExeIconPatcher
{
    private const uint RT_ICON = 3;
    private const uint RT_GROUP_ICON = 14;
    private const ushort LANG = 1033;
    private const uint LOAD_LIBRARY_AS_DATAFILE = 0x00000002;

    private delegate bool EnumResNameProc(IntPtr hModule, IntPtr lpszType, IntPtr lpszName, IntPtr lParam);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr LoadLibraryExW(string lpFileName, IntPtr hFile, uint dwFlags);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool EnumResourceNamesW(IntPtr hModule, IntPtr lpszType, EnumResNameProc lpEnumFunc, IntPtr lParam);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool FreeLibrary(IntPtr hModule);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr BeginUpdateResourceW(string pFileName, bool bDeleteExistingResources);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool UpdateResourceW(
        IntPtr hUpdate, IntPtr lpType, IntPtr lpName, ushort wLanguage,
        [In] byte[] lpData, uint cbData);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool EndUpdateResourceW(IntPtr hUpdate, bool fDiscard);

    private static List<int> ListIntegerResourceIds(string exePath, uint type)
    {
        IntPtr module = LoadLibraryExW(exePath, IntPtr.Zero, LOAD_LIBRARY_AS_DATAFILE);
        if (module == IntPtr.Zero)
            throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not open executable resources");

        var ids = new List<int>();
        try
        {
            EnumResNameProc callback = delegate(IntPtr hModule, IntPtr lpszType, IntPtr lpszName, IntPtr lParam)
            {
                if (((long)lpszName >> 16) == 0)
                    ids.Add((int)lpszName.ToInt64());
                return true;
            };
            if (!EnumResourceNamesW(module, (IntPtr)type, callback, IntPtr.Zero))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not enumerate executable resources");
        }
        finally
        {
            FreeLibrary(module);
        }
        return ids;
    }

    public static void Apply(string exePath, string icoPath)
    {
        byte[] ico = File.ReadAllBytes(icoPath);
        if (ico.Length < 6 || BitConverter.ToUInt16(ico, 0) != 0 || BitConverter.ToUInt16(ico, 2) != 1)
            throw new InvalidDataException("Invalid ICO file");

        int count = BitConverter.ToUInt16(ico, 4);
        if (count == 0 || ico.Length < 6 + count * 16)
            throw new InvalidDataException("ICO file has no images");

        var iconIds = ListIntegerResourceIds(exePath, RT_ICON);
        var groupIds = ListIntegerResourceIds(exePath, RT_GROUP_ICON);

        IntPtr update = BeginUpdateResourceW(exePath, false);
        if (update == IntPtr.Zero)
            throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not begin updating executable resources");

        try
        {
            foreach (int id in iconIds)
            {
                if (!UpdateResourceW(update, (IntPtr)RT_ICON, (IntPtr)id, LANG, null, 0))
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not remove old icon");
            }
            foreach (int id in groupIds)
            {
                if (!UpdateResourceW(update, (IntPtr)RT_GROUP_ICON, (IntPtr)id, LANG, null, 0))
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not remove old icon group");
            }

            var group = new byte[6 + count * 14];
            group[2] = 1;
            group[4] = (byte)count;
            group[5] = (byte)(count >> 8);

            for (int i = 0; i < count; i++)
            {
                int entry = 6 + i * 16;
                byte width = ico[entry];
                byte height = ico[entry + 1];
                byte colors = ico[entry + 2];
                byte reserved = ico[entry + 3];
                ushort planes = BitConverter.ToUInt16(ico, entry + 4);
                ushort bits = BitConverter.ToUInt16(ico, entry + 6);
                uint size = BitConverter.ToUInt32(ico, entry + 8);
                uint offset = BitConverter.ToUInt32(ico, entry + 12);
                if ((long)offset + size > ico.Length)
                    throw new InvalidDataException("ICO image data is truncated");

                var image = new byte[size];
                Buffer.BlockCopy(ico, (int)offset, image, 0, (int)size);
                int iconId = i + 1;
                if (!UpdateResourceW(update, (IntPtr)RT_ICON, (IntPtr)iconId, LANG, image, size))
                    throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not write icon image");

                int groupEntry = 6 + i * 14;
                group[groupEntry] = width;
                group[groupEntry + 1] = height;
                group[groupEntry + 2] = colors;
                group[groupEntry + 3] = reserved;
                Buffer.BlockCopy(BitConverter.GetBytes(planes), 0, group, groupEntry + 4, 2);
                Buffer.BlockCopy(BitConverter.GetBytes(bits), 0, group, groupEntry + 6, 2);
                Buffer.BlockCopy(BitConverter.GetBytes(size), 0, group, groupEntry + 8, 4);
                group[groupEntry + 12] = (byte)iconId;
                group[groupEntry + 13] = (byte)(iconId >> 8);
            }

            if (!UpdateResourceW(update, (IntPtr)RT_GROUP_ICON, (IntPtr)1, LANG, group, (uint)group.Length))
                throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not write icon group");
        }
        catch
        {
            EndUpdateResourceW(update, true);
            throw;
        }

        if (!EndUpdateResourceW(update, false))
            throw new Win32Exception(Marshal.GetLastWin32Error(), "Could not save executable icon");
    }
}
"@

[System.IO.File]::SetAttributes($exe, [System.IO.FileAttributes]::Normal)
[ExeIconPatcher]::Apply($exe, $icon)
Write-Host "Applied icon $icon -> $exe"
