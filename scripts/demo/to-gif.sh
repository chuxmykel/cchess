#!/bin/sh
# A screen recording as a README GIF: sped up (Maestro leaves pauses between
# steps), 10 frames a second, with a palette made for the clip and only the
# changed part of each frame redrawn, which keeps a still screen small.
#
#   scripts/demo/to-gif.sh in.mp4 out.gif [speed (1.5)] [width (480)]
set -eu
usage="usage: to-gif.sh in.mp4 out.gif [speed] [width]"
in=${1:?$usage}
out=${2:?$usage}
speed=${3:-1.5}
width=${4:-480}

ffmpeg -nostdin -v error -y -i "$in" -filter_complex \
  "[0:v]setpts=PTS/$speed,fps=10,scale=$width:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" \
  "$out"
