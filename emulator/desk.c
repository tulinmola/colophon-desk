/*
 * desk.c — what the desk asks of whichever machine was last booted: the frame
 * it has just finished drawing, its keys, and the sound it makes.
 */
#include <stdbool.h>
#include <stdint.h>
#include <string.h>

#include "desk.h"
#include "keyboard.h"
#include "resampler.h"

uint8_t desk_ram_bytes[DESK_RAM_SIZE];
uint8_t desk_rom_bytes[DESK_ROM_SIZE];
uint8_t desk_framebuffer_bytes[DESK_FRAMEBUFFER_SIZE];

typedef char desk_sound_fits[DESK_SOUND_CHANNELS <= RESAMPLER_CHANNELS ? 1 : -1];

static desk_machine_t standing;

void desk_stand(const desk_machine_t *machine) { standing = *machine; }

uint8_t *desk_rom(void) { return desk_rom_bytes; }

/* The beam paints only where it passes, and a tube switched on is dark where
 * it has not yet been. */
void desk_blank_picture(void) {
  const uint32_t size = (uint32_t)standing.framebuffer_width * standing.framebuffer_height;

  memset(desk_framebuffer_bytes, standing.black, size);
}

uint8_t *desk_framebuffer(void) { return desk_framebuffer_bytes; }

uint16_t desk_framebuffer_width(void) { return standing.framebuffer_width; }

uint16_t desk_framebuffer_height(void) { return standing.framebuffer_height; }

/* The board's clock, and the frame its machine draws. On a CPC the second is
   a convention and not an invariant — the CRTC's frame is whatever its
   registers say — which is why it is only ever the slack a caller adds to a
   limit, and never a promise about when a frame ends. */
uint32_t desk_ticks_per_second(void) { return standing.ticks_per_second; }

uint32_t desk_ticks_per_frame(void) { return standing.ticks_per_frame; }

/* The frame is whole in the framebuffer at the moment the beam is parked,
 * and the rest of the sync then paints over its first lines, so a caller
 * reads the picture here and not later. A limit reached on the same tick as
 * a retrace cannot be told from one that ran out, which is why callers give
 * a frame of slack rather than asking for exactly one. */
uint32_t desk_run_until_retrace(uint32_t limit) { return standing.run(limit); }

/* One sample off the cable, as 0xRRGGBB, as the machine's own chip decodes
   it. */
uint32_t desk_rgb(uint8_t sample) { return standing.rgb(sample); }

uint8_t desk_peek(uint16_t address) { return standing.peek(address); }

void desk_press(uint8_t key) { keyboard_press(standing.keyboard, key); }

void desk_release(uint8_t key) { keyboard_release(standing.keyboard, key); }

void desk_release_all(void) { keyboard_release_all(standing.keyboard); }

uint8_t desk_keyboard_lines(void) { return standing.keyboard_lines; }

/* Room for the longest run a page hears between two calls to desk_hear: the
   80ms it may owe and a frame past them, at a device's 192kHz and more. What
   comes past the end is dropped. */
#define DESK_SOUND_FRAMES 32768

/* The resampler is the host's, never the machine's, and is started afresh
   each time the machine is listened to. */
static bool listening;
static resampler_t resampler;
static uint32_t ticks_unheard; /* heard, and not yet run through the resampler */
static float sound_samples[DESK_SOUND_FRAMES * DESK_SOUND_CHANNELS];
static uint32_t sound_frames;

static void run_sound(uint32_t clocks) {
  float *room = sound_samples + (size_t)sound_frames * standing.sound_channels;
  const size_t capacity = DESK_SOUND_FRAMES - (size_t)sound_frames;

  sound_frames += (uint32_t)resampler_run(&resampler, clocks, room, capacity);
}

/* A level is laid down at the tick it changed on, and the ticks between two
   changes are run through at once. */
void desk_heard(bool moved) {
  if (!listening) {
    return;
  }

  if (moved) {
    int32_t levels[DESK_SOUND_CHANNELS] = {0};

    standing.sound(levels);
    run_sound(ticks_unheard);
    ticks_unheard = 0;

    for (uint32_t channel = 0; channel < standing.sound_channels; channel++) {
      resampler_change(&resampler, (int)channel, levels[channel]);
    }
  }

  ticks_unheard++;
}

/* The kernel takes the milliseconds resampler.h warns of to make, so it is
 * made once, as the machine is first made, and never while frames are drawn;
 * the rate is set by whoever listens. */
void desk_make_resampler(void) {
  resampler_init(&resampler, (int)standing.sound_channels, 1.0);
}

uint32_t desk_sound_channels(void) { return standing.sound_channels; }

/* Heard from now on, at the rate given in samples a second, starting from the
 * levels the machine stands at. */
void desk_listen(double rate) {
  int32_t levels[DESK_SOUND_CHANNELS] = {0};

  resampler_restart(&resampler);
  resampler_set_ratio(&resampler, rate / standing.ticks_per_second);
  standing.sound(levels);

  for (uint32_t channel = 0; channel < standing.sound_channels; channel++) {
    resampler_start_at(&resampler, (int)channel, levels[channel]);
  }

  ticks_unheard = 0;
  sound_frames = 0;
  listening = true;
}

void desk_stop_listening(void) { listening = false; }

/* A rate nudged while listening, by a page keeping its sound card fed. */
void desk_set_listening_rate(double rate) {
  resampler_set_ratio(&resampler, rate / standing.ticks_per_second);
}

/* How many samples have been heard since the last call, a machine's channels
 * interleaved, finishing what the ticks heard so far can finish. They stand at
 * desk_sound until the next call. */
uint32_t desk_hear(void) {
  run_sound(ticks_unheard);
  ticks_unheard = 0;

  const uint32_t frames = sound_frames;

  sound_frames = 0;

  return frames * standing.sound_channels;
}

float *desk_sound(void) { return sound_samples; }
