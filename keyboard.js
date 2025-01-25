class VirtualKeyboard {
  constructor() {
    this.keyboard = document.getElementById('keyboard');
    this.output = document.getElementById('output');
    this.playButton = document.getElementById('playButton');
    this.stopButton = document.getElementById('stopButton');
    this.loopButton = document.getElementById('loopButton');
    this.tempoInput = document.getElementById('tempo');
    
    // Add new properties
    this.measureBar = document.querySelector('.measure-marks');
    this.playhead = document.querySelector('.playhead');
    
    this.isPlaying = false;
    this.isLooping = false;
    this.currentPlaybackPosition = 0;
    this.playbackInterval = null;

    this.layout = [
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
      ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
      ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
      ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
    ];

    // Add mobile-specific keys
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
      // Add a new row for space, enter, and backspace
      this.layout.push(['Space', '⏎', '⌫']);
    }

    // Initialize Web Audio API
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    
    // C major scale frequencies starting from C3, ascending consistently
    this.noteMapping = {
      'Q': 130.81, // C3
      'W': 146.83, // D3
      'E': 164.81, // E3
      'R': 174.61, // F3
      'T': 196.00, // G3
      'Y': 220.00, // A3
      'U': 246.94, // B3
      'I': 261.63, // C4
      'O': 293.66, // D4
      'P': 329.63, // E4
      'A': 349.23, // F4
      'S': 392.00, // G4
      'D': 440.00, // A4
      'F': 493.88, // B4
      'G': 523.25, // C5
      'H': 587.33, // D5
      'J': 659.25, // E5
      'K': 698.46, // F5
      'L': 783.99, // G5
      'Z': 880.00, // A5
      'X': 987.77, // B5
      'C': 1046.50, // C6
      'V': 1174.66, // D6
      'B': 1318.51, // E6
      'N': 1396.91, // F6
      'M': 1567.98  // G6
    };
    
    // Sound presets mapped to number keys
    this.soundPresets = {
      '1': { // Basic Sine
        type: 'sine',
        effects: {
          gain: 0.5,
          decay: 0.5
        }
      },
      '2': { // Square Wave
        type: 'square',
        effects: {
          gain: 0.3,
          decay: 0.4
        }
      },
      '3': { // Soft Female Vox
        type: 'sine',
        effects: {
          gain: 0.4,
          decay: 0.8,
          softAttack: true,
          formant: true,
          vibrato: {
            frequency: 5,
            amount: 3
          }
        }
      },
      '4': { // Gentle Flute
        type: 'sine',
        effects: {
          gain: 0.4,
          decay: 0.5,
          breathyNoise: true,
          softAttack: true
        }
      },
      '5': { // FM Synthesis
        type: 'sine',
        effects: {
          gain: 0.4,
          decay: 0.5,
          fm: true,
          fmFreq: 5
        }
      },
      '6': { // Short Pluck
        type: 'triangle',
        effects: {
          gain: 0.5,
          decay: 0.1
        }
      },
      '7': { // Long Release
        type: 'sine',
        effects: {
          gain: 0.4,
          decay: 1.5
        }
      },
      '8': { // Distorted
        type: 'square',
        effects: {
          gain: 0.2,
          decay: 0.3,
          distortion: true
        }
      },
      '9': { // Echo
        type: 'sine',
        effects: {
          gain: 0.4,
          decay: 0.5,
          echo: true
        }
      },
      '0': { // Vibrato
        type: 'sine',
        effects: {
          gain: 0.4,
          decay: 0.7,
          vibrato: true
        }
      }
    };

    this.currentPreset = this.soundPresets['1'];
    
    // Initialize measure marks
    this.initMeasureBar();
    
    this.aiTypingSpeed = 200; // Base delay between letters in ms
    this.aiMinSpeed = 100;    // Minimum delay between letters
    this.aiMaxSpeed = 500;    // Maximum delay between letters
    
    // Add AI prompt button to controls
    const aiPromptButton = document.createElement('button');
    aiPromptButton.className = 'control-btn ai-prompt-btn';
    aiPromptButton.innerHTML = `
      <svg viewBox="0 0 24 24" width="24" height="24">
        <path fill="currentColor" d="M21,12a9,9,0,1,0-9,9A9,9,0,0,0,21,12M12,3a9,9,0,0,1,9,9,8.88,8.88,0,0,1-.63,3.29L13.83,8.75A3,3,0,0,0,8.75,13.83l-6.54,6.54A9,9,0,0,1,12,3m0,16a8.88,8.88,0,0,1-3.29-.63L15.25,11.8A3,3,0,0,0,11.8,8.35L4.34,15.81A9,9,0,0,1,12,19"/>
      </svg>
    `;
    aiPromptButton.title = "Generate AI Music";
    
    const promptControl = document.createElement('div');
    promptControl.className = 'ai-prompt-control';
    promptControl.appendChild(aiPromptButton);
    
    document.querySelector('.playback-controls').appendChild(promptControl);
    
    this.init();
    this.addEventListeners();
    this.setupPlaybackControls();
    this.initHelp();
    this.setupAIPrompt();
  }

  init() {
    this.layout.forEach(row => {
      const rowDiv = document.createElement('div');
      rowDiv.className = 'keyboard-row';
      
      row.forEach(key => {
        const button = document.createElement('button');
        button.className = 'key';
        if (key === '⌫') button.classList.add('backspace-key');
        if (key === 'Space') button.classList.add('space-key');
        button.textContent = key;
        button.dataset.key = key;
        
        // Add note name for letter keys only
        if (/[A-Z]/.test(key)) {
          const freq = this.noteMapping[key];
          const noteName = this.getNoteName(freq);
          button.dataset.note = noteName;
        }
        
        // Prevent focus on mobile
        button.setAttribute('tabindex', '-1');
        
        button.addEventListener('mousedown', (e) => e.preventDefault());
        // Prevent default touch behavior
        button.addEventListener('touchstart', (e) => {
          e.preventDefault();
          const key = e.target.dataset.key;
          this.handleKeyPress(key);
          this.animateKey(e.target);
          
          if (this.noteMapping[key]) {
            this.playNote(this.noteMapping[key]);
          }
        });
        
        rowDiv.appendChild(button);
      });
      
      this.keyboard.appendChild(rowDiv);
    });

    // Prevent textarea from getting focus on mobile
    if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
      this.output.setAttribute('readonly', 'readonly');
    }
  }

  getNoteName(frequency) {
    const noteNames = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    const frequencies = [261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88];
    const index = frequencies.findIndex(freq => Math.abs(freq - frequency) < 0.1);
    return index !== -1 ? noteNames[index] : '';
  }

  playNote(frequency) {
    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();
    let lastNode = oscillator;

    oscillator.type = this.currentPreset.type;
    const effects = this.currentPreset.effects;
    const now = this.audioContext.currentTime;

    // Add formant filtering for vowel-like sounds
    if (effects.formant) {
      // Create formant filters for female 'ah' vowel sound
      const formantFreqs = [850, 2200, 3200]; // Female 'ah' formant frequencies
      const bandwidths = [80, 100, 120];
      const gains = [1, 0.75, 0.12];

      const formantFilters = formantFreqs.map((freq, i) => {
        const filter = this.audioContext.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = freq;
        filter.Q.value = freq / bandwidths[i];
        filter.gain.value = gains[i];
        return filter;
      });

      // Connect filters in parallel
      formantFilters.forEach(filter => {
        lastNode.connect(filter);
        filter.connect(gainNode);
      });
    } else {
      lastNode.connect(gainNode);
    }

    // Modified vibrato for more natural vocal-like variation
    if (effects.vibrato) {
      const vibrato = this.audioContext.createOscillator();
      const vibratoGain = this.audioContext.createGain();
      vibrato.frequency.value = effects.vibrato.frequency || 5;
      vibratoGain.gain.value = effects.vibrato.amount || 3;
      vibrato.connect(vibratoGain);
      vibratoGain.connect(oscillator.frequency);
      vibrato.start();
    }

    // Soft attack envelope
    if (effects.softAttack) {
      gainNode.gain.setValueAtTime(0, now);
      gainNode.gain.linearRampToValueAtTime(effects.gain, now + 0.1);
      gainNode.gain.exponentialRampToValueAtTime(effects.gain * 0.8, now + 0.2);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + effects.decay);
    } else {
      gainNode.gain.setValueAtTime(effects.gain, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + effects.decay);
    }

    oscillator.frequency.setValueAtTime(frequency, now);
    
    if (!effects.softAttack) {
      gainNode.gain.exponentialRampToValueAtTime(
        0.01, 
        now + effects.decay
      );
    } else {
      gainNode.gain.exponentialRampToValueAtTime(
        0.01, 
        now + effects.decay + 0.1
      );
    }
    
    gainNode.connect(this.audioContext.destination);
    oscillator.start();
    oscillator.stop(now + effects.decay + (effects.softAttack ? 0.1 : 0));
  }

  initMeasureBar() {
    // Create 8 measure marks (1 bar of 8 eighth notes)
    for (let i = 0; i < 8; i++) {
      const mark = document.createElement('div');
      mark.className = 'measure-mark';
      if (i % 2 === 0) mark.classList.add('beat');
      this.measureBar.appendChild(mark);
    }
  }

  handleKeyPress(key) {
    // Prevent sound preset changes if tempo input is focused
    if (/[0-9]/.test(key) && document.activeElement === this.tempoInput) {
      return;
    }

    // Add space handling
    if (key === 'Space') {
      const cursorPos = this.output.selectionStart;
      const textBefore = this.output.value.substring(0, cursorPos);
      const textAfter = this.output.value.substring(cursorPos);
      this.output.value = textBefore + ' ' + textAfter;
      this.output.setSelectionRange(cursorPos + 1, cursorPos + 1);
      return;
    }

    // Handle enter key (both symbol and text version)
    if (key === '⏎' || key === 'ENTER') {
      const cursorPos = this.output.selectionStart;
      const textBefore = this.output.value.substring(0, cursorPos);
      const textAfter = this.output.value.substring(cursorPos);
      
      // Calculate how many characters until next measure (8 beats)
      const charsInCurrentMeasure = textBefore.length % 8;
      const spacesToAdd = 8 - charsInCurrentMeasure;
      
      const spaces = ' '.repeat(spacesToAdd);
      this.output.value = textBefore + spaces + textAfter;
      this.output.focus();
      this.output.setSelectionRange(cursorPos + spacesToAdd, cursorPos + spacesToAdd);
      return;
    }

    // Add backspace handling
    if (key === '⌫') {
      const cursorPos = this.output.selectionStart;
      if (cursorPos > 0) {
        const textBefore = this.output.value.substring(0, cursorPos - 1);
        const textAfter = this.output.value.substring(cursorPos);
        this.output.value = textBefore + textAfter;
        this.output.setSelectionRange(cursorPos - 1, cursorPos - 1);
      }
      return;
    }

    // Check if it's a number key (preset selection)
    if (/[0-9]/.test(key)) {
      this.currentPreset = this.soundPresets[key];
      // Highlight current preset
      document.querySelectorAll('.key').forEach(k => k.classList.remove('active-preset'));
      document.querySelector(`[data-key="${key}"]`).classList.add('active-preset');
      return;
    }

    const cursorPos = this.output.selectionStart;
    const textBefore = this.output.value.substring(0, cursorPos);
    const textAfter = this.output.value.substring(cursorPos);
    
    this.output.value = textBefore + key + textAfter;
    this.output.focus();
    this.output.setSelectionRange(cursorPos + 1, cursorPos + 1);
  }

  setupPlaybackControls() {
    this.playButton.addEventListener('click', () => {
      if (!this.isPlaying) {
        this.startPlayback();
      } else {
        this.pausePlayback();
      }
    });

    this.stopButton.addEventListener('click', () => {
      this.stopPlayback();
    });

    this.loopButton.addEventListener('click', () => {
      this.isLooping = !this.isLooping;
      this.loopButton.classList.toggle('looping');
    });
  }

  startPlayback() {
    if (this.output.value.trim() === '') return;

    this.isPlaying = true;
    this.playButton.classList.add('playing');
    
    const bpm = parseInt(this.tempoInput.value) || 120;
    const beatDuration = (60 / bpm) * 1000; // Duration of one beat in milliseconds
    const eighthNoteDuration = beatDuration / 2; // Duration of eighth note

    this.clearActiveBeat();

    this.playbackInterval = setInterval(() => {
      const sequence = this.output.value.toUpperCase();
      const beatIndex = this.currentPlaybackPosition % 8;
      
      if (this.currentPlaybackPosition >= sequence.length) {
        if (this.isLooping) {
          // Only reset position if we're at the end of a measure
          if (beatIndex === 0) {
            this.currentPlaybackPosition = 0;
          }
        } else if (beatIndex === 0) {
          // If not looping and we're at the end of a measure, stop
          this.stopPlayback();
          return;
        }
        // If we're past the sequence but not at measure end, continue with silence
      }

      this.clearActiveBeat();
      const measureMarks = document.querySelectorAll('.measure-mark');
      measureMarks[beatIndex].classList.add('active');

      // Only play notes if we're still within the sequence
      if (this.currentPlaybackPosition < sequence.length) {
        const currentChar = sequence[this.currentPlaybackPosition];
        if (currentChar && currentChar !== ' ' && this.noteMapping[currentChar]) {
          const keyEl = this.keyboard.querySelector(`[data-key="${currentChar}"]`);
          if (keyEl) {
            this.animateKey(keyEl);
            this.playNote(this.noteMapping[currentChar]);
          }
        }
      }

      this.currentPlaybackPosition++;
    }, eighthNoteDuration);
  }

  clearActiveBeat() {
    document.querySelectorAll('.measure-mark').forEach(mark => {
      mark.classList.remove('active');
    });
  }

  pausePlayback() {
    this.isPlaying = false;
    this.playButton.classList.remove('playing');
    clearInterval(this.playbackInterval);
    this.clearActiveBeat();
  }

  stopPlayback() {
    this.pausePlayback();
    this.currentPlaybackPosition = 0;
    this.clearActiveBeat();
  }

  addEventListeners() {
    // Virtual keyboard clicks
    this.keyboard.addEventListener('mousedown', (e) => {
      if (e.target.matches('.key')) {
        const key = e.target.dataset.key;
        
        // Prevent sound preset changes if tempo input is focused
        if (/[0-9]/.test(key) && document.activeElement === this.tempoInput) {
          return;
        }
        
        this.handleKeyPress(key);
        this.animateKey(e.target);
        
        if (this.noteMapping[key]) {
          this.playNote(this.noteMapping[key]);
        }
      }
    });

    // Physical keyboard presses
    document.addEventListener('keydown', (e) => {
      // Allow normal input when tempo input is focused
      if (document.activeElement === this.tempoInput) {
        if (!/[0-9]/.test(e.key)) {
          e.preventDefault();
        }
        return;
      }

      if (e.key === 'Enter' && document.activeElement === this.output) {
        e.preventDefault();
        this.handleKeyPress('ENTER');
      }
      else if (/^[a-zA-Z0-9]$/.test(e.key)) {
        e.preventDefault();
        const key = e.key.toUpperCase();
        const keyEl = this.keyboard.querySelector(`[data-key="${key}"]`);
        if (keyEl) {
          this.handleKeyPress(key);
          this.animateKey(keyEl);
          
          if (this.noteMapping[key]) {
            this.playNote(this.noteMapping[key]);
          }
        }
      }
    });

    // Update tempo input validation with improved empty value handling
    this.tempoInput.addEventListener('input', (e) => {
      let value = e.target.value.replace(/[^0-9]/g, '');
      
      // Allow empty value for typing
      if (value === '') {
        e.target.value = '';
        return;
      }
      
      value = parseInt(value);
      if (value > 240) value = 240;
      e.target.value = value;
      
      // Only restart playback if the value is valid
      if (value >= 40 && value <= 240 && this.isPlaying) {
        this.stopPlayback();
        this.startPlayback();
      }
    });

    // Update blur handler to enforce limits only when leaving the field
    this.tempoInput.addEventListener('blur', () => {
      let value = this.tempoInput.value;
      
      // If empty or below minimum when leaving field, set to minimum
      if (value === '' || parseInt(value) < 40) {
        value = 40;
      }
      
      value = parseInt(value);
      if (value > 240) value = 240;
      this.tempoInput.value = value;
    });

    // Prevent keyboard events when tempo input is focused
    this.tempoInput.addEventListener('keydown', (e) => {
      e.stopPropagation(); // Prevent the main keyboard handler from intercepting
    });

    // Handle focus/blur for mobile
    this.tempoInput.addEventListener('focus', () => {
      // Enable keyboard input when focused
      this.tempoInput.readOnly = false;
    });

    this.tempoInput.addEventListener('blur', () => {
      // Force valid number on blur
      let value = parseInt(this.tempoInput.value);
      if (!value || value < 40) value = 40;
      if (value > 240) value = 240;
      this.tempoInput.value = value;
    });
  }

  animateKey(keyElement) {
    keyElement.classList.add('pressed');
    setTimeout(() => keyElement.classList.remove('pressed'), 100);
  }

  setupAIPrompt() {
    const aiPromptBtn = document.querySelector('.ai-prompt-btn');
    
    aiPromptBtn.addEventListener('click', async () => {
      try {
        // Show loading state
        aiPromptBtn.disabled = true;
        aiPromptBtn.innerHTML = `
          <svg class="spinner" viewBox="0 0 24 24" width="24" height="24">
            <path fill="currentColor" d="M12,4V2A10,10,0,0,0,2,12h2A8,8,0,0,1,12,4Z"/>
          </svg>
        `;

        const response = await this.getAIResponse();
        
        // Stop any current playback
        this.stopPlayback();
        
        // Clear the output
        this.output.value = '';
        
        // Calculate typing speed based on tempo
        const tempo = parseInt(this.tempoInput.value) || 120;
        this.aiTypingSpeed = Math.max(
          this.aiMinSpeed,
          Math.min(this.aiMaxSpeed, 60000 / (tempo * 2))
        );
        
        // Type out the response
        await this.typeAIResponse(response);
        
        // Reset button state
        aiPromptBtn.disabled = false;
        aiPromptBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="24" height="24">
            <path fill="currentColor" d="M21,12a9,9,0,1,0-9,9A9,9,0,0,0,21,12M12,3a9,9,0,0,1,9,9,8.88,8.88,0,0,1-.63,3.29L13.83,8.75A3,3,0,0,0,8.75,13.83l-6.54,6.54A9,9,0,0,1,12,3m0,16a8.88,8.88,0,0,1-3.29-.63L15.25,11.8A3,3,0,0,0,11.8,8.35L4.34,15.81A9,9,0,0,1,12,19"/>
          </svg>
        `;
      } catch (error) {
        console.error('Error generating AI response:', error);
        // Reset button state on error
        aiPromptBtn.disabled = false;
        aiPromptBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="24" height="24">
            <path fill="currentColor" d="M21,12a9,9,0,1,0-9,9A9,9,0,0,0,21,12M12,3a9,9,0,0,1,9,9,8.88,8.88,0,0,1-.63,3.29L13.83,8.75A3,3,0,0,0,8.75,13.83l-6.54,6.54A9,9,0,0,1,12,3m0,16a8.88,8.88,0,0,1-3.29-.63L15.25,11.8A3,3,0,0,0,11.8,8.35L4.34,15.81A9,9,0,0,1,12,19"/>
          </svg>
        `;
      }
    });
  }

  async getAIResponse() {
    const response = await fetch('/api/ai_completion', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        prompt: `Generate a musical sequence in a haiku-like pattern using only the letters A-G and spaces.
        Follow the traditional haiku structure: 
        - First line: 5 sounds
        - Second line: 7 sounds
        - Third line: 5 sounds
        
        Add appropriate spaces for rhythm and pauses.
        Avoid repeating the same note more than twice in succession.

        <typescript-interface>
        interface Response {
          sequence: string;
        }
        </typescript-interface>

        <example>
        {
          "sequence": "C D E G C\\nE G A C E G C\\nG E C D C"
        }
        </example>`,
        data: ""
      }),
    });

    const data = await response.json();
    
    // Process the haiku format - replace newlines with extra spaces for timing
    return data.sequence.toUpperCase().replace(/\\n/g, '   ');
  }

  async typeAIResponse(text) {
    let currentPosition = 0;
    
    const typeNextChar = () => {
      return new Promise((resolve) => {
        if (currentPosition >= text.length) {
          resolve();
          return;
        }

        const char = text[currentPosition];
        const keyEl = this.keyboard.querySelector(`[data-key="${char}"]`);
        
        if (keyEl) {
          // Only process valid musical notes and spaces
          if (char === ' ' || (char >= 'A' && char <= 'G')) {
            this.handleKeyPress(char);
            this.animateKey(keyEl);
            
            if (this.noteMapping[char]) {
              this.playNote(this.noteMapping[char]);
            }
          }
        }
        
        currentPosition++;
        
        // Add slight variation to timing between lines for haiku feel
        let delay = this.aiTypingSpeed;
        if (text[currentPosition - 1] === ' ' && text[currentPosition] === ' ') {
          // Add extra pause between lines
          delay *= 2;
        }
        
        // Add natural variation
        const variation = (Math.random() - 0.5) * (this.aiTypingSpeed * 0.2);
        delay += variation;
        
        setTimeout(() => resolve(), delay);
      });
    };

    // Type each character with delay
    while (currentPosition < text.length) {
      await typeNextChar();
    }
  }

  initHelp() {
    // Create help button
    const helpButton = document.createElement('button');
    helpButton.className = 'help-button';
    helpButton.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18">
        <path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z"/>
      </svg>
    `;
    document.body.appendChild(helpButton);

    // Create modal overlay
    const modalOverlay = document.createElement('div');
    modalOverlay.className = 'modal-overlay';
    modalOverlay.innerHTML = `
      <div class="help-modal">
        <h2>Musical Virtual Keyboard Guide</h2>
        
        <h3>Getting Started</h3>
        <p>This musical keyboard allows you to create melodies using your computer keyboard or by clicking the virtual keys.</p>
        
        <h3>Sound Presets</h3>
        <p>Select different sound presets using number keys <span class="key-combination">0-9</span>:</p>
        <ul>
          <li><span class="key-combination">1</span> - Basic Sine</li>
          <li><span class="key-combination">2</span> - Square Wave</li>
          <li><span class="key-combination">3</span> - Soft Female Vox</li>
          <li><span class="key-combination">4</span> - Gentle Flute</li>
          <li><span class="key-combination">5</span> - FM Synthesis</li>
          <li><span class="key-combination">6</span> - Short Pluck</li>
          <li><span class="key-combination">7</span> - Long Release</li>
          <li><span class="key-combination">8</span> - Distorted</li>
          <li><span class="key-combination">9</span> - Echo</li>
          <li><span class="key-combination">0</span> - Vibrato</li>
        </ul>

        <h3>Playing Notes</h3>
        <p>Use the letter keys to play notes. The keyboard follows the C major scale starting from C3, ascending consistently through each row.</p>
        <p>Each key's corresponding note is shown in the bottom-right corner of the key.</p>

        <h3>Composing</h3>
        <p>Notes you play are recorded in the text box. Spaces represent silence.</p>
        <p>Press <span class="key-combination">Enter</span> to skip to the next bar - this will add spaces until the next measure begins.</p>

        <h3>Playback Controls</h3>
        <ul>
          <li>Play/Pause - Start or pause playback</li>
          <li>Stop - Stop playback and reset to beginning</li>
          <li>Loop - Toggle loop mode (completes current bar before looping)</li>
          <li>BPM - Adjust tempo (40-240 beats per minute)</li>
        </ul>

        <h3>Visual Feedback</h3>
        <p>The measure bar above the text box shows 8 beats (eighth notes). Active beats flash during playback to help you stay in time.</p>
        
        <button class="close-modal">
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path fill="currentColor" d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
          </svg>
        </button>
      </div>
    `;
    document.body.appendChild(modalOverlay);

    // Add event listeners
    helpButton.addEventListener('click', () => {
      modalOverlay.classList.add('active');
    });

    modalOverlay.querySelector('.close-modal').addEventListener('click', () => {
      modalOverlay.classList.remove('active');
    });

    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) {
        modalOverlay.classList.remove('active');
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new VirtualKeyboard();
});