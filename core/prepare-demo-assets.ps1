param([string]$Folder)
# Generate neutral fallback covers.
$root=Split-Path $PSScriptRoot -Parent
Add-Type -AssemblyName System.Drawing
if(!$Folder){$Folder=Join-Path $root 'public\covers'}
$folder=$Folder;New-Item -ItemType Directory -Force $folder|Out-Null
$names=@('ephemere','horizon','nuit-claire','reflets','sillage','solstice')
$colors=@('#705873','#35556c','#333e64','#66566d','#396b62','#8b704f')
for($i=0;$i -lt $names.Count;$i++){
 $file=Join-Path $folder ($names[$i]+'.jpg');if(Test-Path $file){continue}
 $b=New-Object Drawing.Bitmap 512,512;$g=[Drawing.Graphics]::FromImage($b)
 $r=New-Object Drawing.Rectangle 0,0,512,512
 $brush=New-Object Drawing.Drawing2D.LinearGradientBrush($r,([Drawing.ColorTranslator]::FromHtml($colors[$i])),([Drawing.Color]::FromArgb(19,23,31)),45)
 $g.FillRectangle($brush,$r)
 $pen=New-Object Drawing.Pen ([Drawing.Color]::FromArgb(135,255,255,255)),8
 for($j=0;$j -lt 6;$j++){$height=45+($j%3)*35;$x=156+$j*40;$g.DrawLine($pen,$x,256-$height,$x,256+$height)}
 $b.Save($file,[Drawing.Imaging.ImageFormat]::Jpeg);$pen.Dispose();$brush.Dispose();$g.Dispose();$b.Dispose()
}
