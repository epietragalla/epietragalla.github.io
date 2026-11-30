document.addEventListener('DOMContentLoaded', () => {

  // SINTETIZADOR DE EFEITOS SONOROS (Web Audio API)
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  // Som de Plim-Plim Mágico
  function playMagicSound() {
    initAudio();
    if (!audioCtx) return;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
    osc.frequency.exponentialRampToValueAtTime(1046.50, audioCtx.currentTime + 0.3); // C6

    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.3);
  }

  // Som de Rolar Dados
  function playDiceSound() {
    initAudio();
    if (!audioCtx) return;

    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'square';
        osc.frequency.setValueAtTime(150 + Math.random() * 200, audioCtx.currentTime);

        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start();
        osc.stop(audioCtx.currentTime + 0.08);
      }, i * 80);
    }
  }

  // 1. Menu Hamburguer Mobile
  const menuToggle = document.getElementById('menuToggle');
  const navLinks = document.getElementById('navLinks');

  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      navLinks.classList.toggle('active');
      menuToggle.classList.toggle('active');
      playMagicSound();
    });

    document.querySelectorAll('.nav-links a').forEach(link => {
      link.addEventListener('click', () => {
        navLinks.classList.remove('active');
        menuToggle.classList.remove('active');
      });
    });
  }

  // 2. Rolagem Suave dos Links
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId === '#') return;
      
      const target = document.querySelector(targetId);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  });

  // 3. Mini-jogo do Dado Mágico no Hero
  const rollDiceBtn = document.getElementById('rollDiceBtn');
  const diceIcon = document.getElementById('diceIcon');
  const diceResult = document.getElementById('diceResult');

  const diceMessages = {
    1: "🎲 Rolou 1! Um tropeço desajeitado, mas com um sorriso no rosto!",
    2: "🎲 Rolou 2! Você ouve um zumbido suspeito na floresta...",
    3: "🎲 Rolou 3! Você encontrou um pergaminho antigo de poção!",
    4: "🎲 Rolou 4! Defesa bem-sucedida! Seu escudo brilhou!",
    5: "🎲 Rolou 5! Sucesso! Um Inseto Gigante saiu correndo!",
    6: "🎲 Rolou 6! CRÍTICO MÁGICO! A Vila Velha celebra sua vitória! 🌟"
  };

  if (rollDiceBtn && diceIcon && diceResult) {
    rollDiceBtn.addEventListener('click', () => {
      playDiceSound();
      diceIcon.classList.add('rolling');
      diceResult.style.opacity = '0.5';
      diceResult.textContent = 'Girando os dados do destino...';

      setTimeout(() => {
        diceIcon.classList.remove('rolling');
        const result = Math.floor(Math.random() * 6) + 1;
        diceResult.textContent = diceMessages[result];
        diceResult.style.opacity = '1';
        playMagicSound();
      }, 600);
    });
  }

  // 4. ROLAGENS DE REVELAÇÃO (Cards Interativos)
  const magicCards = document.querySelectorAll('.magic-card');

  magicCards.forEach(card => {
    card.addEventListener('click', () => {
      const revelationText = card.getAttribute('data-revelation');
      const paragraph = card.querySelector('p');

      if (!card.classList.contains('revealed')) {
        card.classList.add('revealed');
        card.setAttribute('data-original-text', paragraph.textContent);
        paragraph.textContent = revelationText;
        playMagicSound();
      } else {
        card.classList.remove('revealed');
        const originalText = card.getAttribute('data-original-text');
        if (originalText) paragraph.textContent = originalText;
      }
    });
  });

  // 5. FRASES MÁGICAS ALEATÓRIAS DO MAGO ZAIMEN (Rodapé)
  const wizardBtn = document.getElementById('wizardBtn');
  const wizardBubble = document.getElementById('wizardBubble');

  const wizardPhrases = [
    "🧙‍♂️ 'Unam-se, ajudem uns aos outros e sempre serão vitoriosos!'",
    "🧙‍♂️ 'Cuidado com os Insetos Gigantes nas Cavernas sem Luz!'",
    "🧙‍♂️ 'Prepare seus dados, a maior aventura é a sua imaginação!'",
    "🧙‍♂️ 'Em Vila Velha, até o menor dos heróis pode realizar atos gigantescos!'",
    "🧙‍♂️ 'Que a Luz Interior ilumine o caminho da sua equipe!'"
  ];

  if (wizardBtn && wizardBubble) {
    wizardBtn.addEventListener('click', () => {
      playMagicSound();
      const randomPhrase = wizardPhrases[Math.floor(Math.random() * wizardPhrases.length)];
      wizardBubble.textContent = randomPhrase;
    });
  }

  // 6. Efeito Mágico de Faíscas/Partículas ao Clicar na Tela
  document.addEventListener('click', (e) => {
    for (let i = 0; i < 4; i++) {
      createSparkle(e.clientX, e.clientY);
    }
  });

  function createSparkle(x, y) {
    const sparkle = document.createElement('div');
    sparkle.className = 'magic-sparkle';
    
    sparkle.style.left = `${x}px`;
    sparkle.style.top = `${y}px`;

    const dx = (Math.random() - 0.5) * 80;
    const dy = (Math.random() - 0.5) * 80;
    sparkle.style.setProperty('--dx', `${dx}px`);
    sparkle.style.setProperty('--dy', `${dy}px`);

    const colors = ['#f8b42c', '#703893', '#00a8e8', '#ffffff'];
    sparkle.style.background = colors[Math.floor(Math.random() * colors.length)];

    document.body.appendChild(sparkle);

    setTimeout(() => {
      sparkle.remove();
    }, 800);
  }

  // 7. Modal da Lista de Apoiadores
  const openModalBtn = document.getElementById('openSupportersModal');
  const closeModalBtn = document.getElementById('closeSupportersModal');
  const supportersModal = document.getElementById('supportersModal');

  if (openModalBtn && closeModalBtn && supportersModal) {
    openModalBtn.addEventListener('click', () => {
      supportersModal.classList.add('active');
      document.body.style.overflow = 'hidden';
      playMagicSound();
    });

    closeModalBtn.addEventListener('click', () => {
      supportersModal.classList.remove('active');
      document.body.style.overflow = 'auto';
    });

    supportersModal.addEventListener('click', (e) => {
      if (e.target === supportersModal) {
        supportersModal.classList.remove('active');
        document.body.style.overflow = 'auto';
      }
    });
  }

  // 8. Modal de Carrossel da Galeria + Faixa Horizontal
  const galleryTrack = document.getElementById('galleryTrack');
  const galleryScrollPrev = document.getElementById('galleryScrollPrev');
  const galleryScrollNext = document.getElementById('galleryScrollNext');

  if (galleryTrack && galleryScrollPrev && galleryScrollNext) {
    galleryScrollNext.addEventListener('click', () => {
      galleryTrack.scrollBy({ left: 290, behavior: 'smooth' });
      playMagicSound();
    });

    galleryScrollPrev.addEventListener('click', () => {
      galleryTrack.scrollBy({ left: -290, behavior: 'smooth' });
      playMagicSound();
    });
  }

  const galleryItems = document.querySelectorAll('.gallery-item');
  const galleryModal = document.getElementById('galleryModal');
  const closeGalleryModal = document.getElementById('closeGalleryModal');
  const carouselImg = document.getElementById('carouselImg');
  const carouselCaption = document.getElementById('carouselCaption');
  const carouselCounter = document.getElementById('carouselCounter');
  const prevBtn = document.getElementById('prevSlide');
  const nextBtn = document.getElementById('nextSlide');

  let galleryData = [];
  let currentImageIndex = 0;

  galleryItems.forEach((item, index) => {
    const img = item.querySelector('img');
    if (img) {
      galleryData.push({
        src: img.getAttribute('src'),
        alt: img.getAttribute('alt') || 'Imagem da Galeria'
      });
    }

    item.addEventListener('click', () => {
      openGallery(index);
    });
  });

  function openGallery(index) {
    currentImageIndex = index;
    updateCarousel();
    galleryModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    playMagicSound();
  }

  function closeGallery() {
    galleryModal.classList.remove('active');
    document.body.style.overflow = 'auto';
  }

  function updateCarousel() {
    if (galleryData.length === 0) return;
    const currentData = galleryData[currentImageIndex];
    carouselImg.src = currentData.src;
    carouselImg.alt = currentData.alt;
    carouselCaption.textContent = currentData.alt;
    carouselCounter.textContent = `${currentImageIndex + 1} / ${galleryData.length}`;
  }

  function nextSlide() {
    currentImageIndex = (currentImageIndex + 1) % galleryData.length;
    updateCarousel();
    playMagicSound();
  }

  function prevSlide() {
    currentImageIndex = (currentImageIndex - 1 + galleryData.length) % galleryData.length;
    updateCarousel();
    playMagicSound();
  }

  if (galleryModal) {
    prevBtn.addEventListener('click', prevSlide);
    nextBtn.addEventListener('click', nextSlide);
    closeGalleryModal.addEventListener('click', closeGallery);

    galleryModal.addEventListener('click', (e) => {
      if (e.target === galleryModal) {
        closeGallery();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!galleryModal.classList.contains('active')) return;
      if (e.key === 'ArrowRight') nextSlide();
      if (e.key === 'ArrowLeft') prevSlide();
      if (e.key === 'Escape') closeGallery();
    });
  }

  // 9. Efeito Parallax Fluido
  const parallaxImages = document.querySelectorAll('.parallax-img');

  function updateParallax() {
    const scrollY = window.pageYOffset;
    const windowHeight = window.innerHeight;

    parallaxImages.forEach(img => {
      const parentSection = img.closest('section');
      if (!parentSection) return;

      const sectionTop = parentSection.offsetTop;
      const sectionHeight = parentSection.offsetHeight;

      if (scrollY + windowHeight > sectionTop && scrollY < sectionTop + sectionHeight) {
        const speed = 0.35;
        const yPos = (scrollY - sectionTop) * speed;
        img.style.transform = `translate3d(0, ${yPos}px, 0)`;
      }
    });
  }

  window.addEventListener('scroll', () => {
    window.requestAnimationFrame(updateParallax);
  });
  
  updateParallax();

  // 10. ÁREA SEGURA DE APOIADORES (SHA-256 + SALTING ESTÁTICO)
  
  const SALT = "FazDeContaRPG_2026_SecretSalt_#Key!";

  // Senhas padrão atuais:
  // - Apoiadores do Livro: livro2026
  // - Apoiadores do Insetário: insetario2026
  // - Clube Faz de Conta RPG: clube2026
  const supportersConfig = {
    livro: {
      title: "Apoiadores do Livro",
      saltedHash: "0a53f656002f5a6b0c268c34dc41496a7aa8749d63c5c93540cf39a3e6a715f1",
      driveUrl: "https://drive.google.com/drive/folders/1_D8Kh6WIWpuJY3xHs7egKE6PzcdFiTgc"
    },
    insetario: {
      title: "Apoiadores do Insetário",
      saltedHash: "0235ad8aa25588ef2db44dcc655f2fe45ed8fcbcac2cb7dfec77b07db3aa6bf9",
      driveUrl: "https://drive.google.com/drive/folders/1_D8Kh6WIWpuJY3xHs7egKE6PzcdFiTgc"
    },
    clube: {
      title: "Clube Faz de Conta RPG",
      saltedHash: "6c2db6d1c8c93582103fca5f4625b1bd57fae136f2ca97fece9cb2bbd6313361",
      driveUrl: "https://drive.google.com/drive/folders/1_D8Kh6WIWpuJY3xHs7egKE6PzcdFiTgc"
    }
  };

  const passwordModal = document.getElementById('passwordModal');
  const closePasswordModal = document.getElementById('closePasswordModal');
  const supporterModalTitle = document.getElementById('supporterModalTitle');
  const supporterPasswordForm = document.getElementById('supporterPasswordForm');
  const supporterPasswordInput = document.getElementById('supporterPasswordInput');
  const passwordErrorMessage = document.getElementById('passwordErrorMessage');
  const supporterBtns = document.querySelectorAll('.supporter-btn');

  let activeSupporterType = null;

  supporterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeSupporterType = btn.getAttribute('data-supporter-type');
      const config = supportersConfig[activeSupporterType];

      if (config) {
        supporterModalTitle.textContent = config.title;
        supporterPasswordInput.value = '';
        passwordErrorMessage.textContent = '';
        passwordModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        playMagicSound();
      }
    });
  });

  if (closePasswordModal && passwordModal) {
    closePasswordModal.addEventListener('click', () => {
      passwordModal.classList.remove('active');
      document.body.style.overflow = 'auto';
    });

    passwordModal.addEventListener('click', (e) => {
      if (e.target === passwordModal) {
        passwordModal.classList.remove('active');
        document.body.style.overflow = 'auto';
      }
    });
  }

  // Algoritmo nativo de Hash SHA-256 com suporte a Salting e Unicode Normalization
  async function generateSaltedHash(password) {
    const cleanPassword = password.normalize('NFKC').trim().toLowerCase();
    const saltedInput = cleanPassword + SALT;
    
    // Web Crypto API nativa do navegador
    if (window.crypto && window.crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(saltedInput);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }

    // Algoritmo de fallback se aberto sob protocolos muito restritos
    let hash = 0;
    for (let i = 0; i < saltedInput.length; i++) {
      const char = saltedInput.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0;
    }
    return hash.toString();
  }

  if (supporterPasswordForm) {
    supporterPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const enteredPassword = supporterPasswordInput.value;
      const config = supportersConfig[activeSupporterType];

      if (!config) return;

      const enteredHash = await generateSaltedHash(enteredPassword);

      if (enteredHash === config.saltedHash) {
        passwordErrorMessage.style.color = '#2e8b57';
        passwordErrorMessage.textContent = '✨ Senha correta! Redirecionando...';
        playMagicSound();

        setTimeout(() => {
          passwordModal.classList.remove('active');
          document.body.style.overflow = 'auto';
          window.open(config.driveUrl, '_blank', 'noopener,noreferrer');
        }, 800);
      } else {
        passwordErrorMessage.style.color = '#d9534f';
        passwordErrorMessage.textContent = '❌ Senha incorreta. Tente novamente!';
        supporterPasswordInput.select();
      }
    });
  }

 // ==========================================
  // LOGIN DO BAÚ DO ASSINANTE + 1º ACESSO (8 DÍGITOS)
  // ==========================================
  const openBauBtn = document.getElementById('openBauLoginBtn');
  const closeBauBtn = document.getElementById('closeBauLoginModal');
  const bauModal = document.getElementById('bauLoginModal');
  const bauModalTitle = document.getElementById('bauModalTitle');
  const bauModalSubtitle = document.getElementById('bauModalSubtitle');

  // Elementos Etapa 1 (Login)
  const bauForm = document.getElementById('bauLoginForm');
  const bauFeedback = document.getElementById('bauLoginFeedback');
  const bauSubmitBtn = document.getElementById('bauSubmitBtn');
  const toggleSenhaBtn = document.getElementById('toggleSenhaVisibility');
  const bauSenhaInput = document.getElementById('bauLoginSenha');

  // Elementos Etapa 2 (Criar Nova Senha)
  const bauNewPassForm = document.getElementById('bauNewPasswordForm');
  const bauNewPassInput = document.getElementById('bauNewPassInput');
  const bauConfirmPassInput = document.getElementById('bauConfirmPassInput');
  const toggleNewPassBtn = document.getElementById('toggleNewPassVisibility');
  const bauNewPassFeedback = document.getElementById('bauNewPassFeedback');
  const bauSaveNewPassBtn = document.getElementById('bauSaveNewPassBtn');

  let tempLoginNome = "";
  let tempLoginEmail = "";

 const ENCODED_API_URL = "aHR0cHM6Ly9zY3JpcHQuZ29vZ2xlLmNvbS9tYWNyb3Mvcy9BS2Z5Y2J6ZUpIUmpFeXlNMktwRnJONlQxLXR2eVRJdXVuUmpmdkdweXFreVg5YjdWcHo4U21tNTdKaVE2SzJIcUU0bjEyby9leGVj";
 
  // Função auxiliar para o olhinho de senha
  function setupPasswordToggle(btn, input) {
    if (btn && input) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isPassword = input.getAttribute('type') === 'password';
        input.setAttribute('type', isPassword ? 'text' : 'password');
        btn.textContent = isPassword ? '🙈' : '👁️';
      });
    }
  }

  setupPasswordToggle(toggleSenhaBtn, bauSenhaInput);
  setupPasswordToggle(toggleNewPassBtn, bauNewPassInput);

  // Resetar modal ao abrir
  if (openBauBtn && bauModal) {
    openBauBtn.addEventListener('click', () => {
      bauModalTitle.textContent = "Baú do Assinante";
      bauModalSubtitle.textContent = "Digite seu Nome e sua Senha (no 1º acesso, use seu E-mail cadastrado):";
      
      bauForm.style.display = 'flex';
      bauNewPassForm.style.display = 'none';
      
      bauFeedback.textContent = '';
      bauNewPassFeedback.textContent = '';
      bauForm.reset();
      bauNewPassForm.reset();
      bauSubmitBtn.disabled = false;
      bauSaveNewPassBtn.disabled = false;

      if (bauSenhaInput) bauSenhaInput.setAttribute('type', 'password');
      if (toggleSenhaBtn) toggleSenhaBtn.textContent = '👁️';
      if (bauNewPassInput) bauNewPassInput.setAttribute('type', 'password');
      if (toggleNewPassBtn) toggleNewPassBtn.textContent = '👁️';

      bauModal.classList.add('active');
      document.body.style.overflow = 'hidden';
    });

    closeBauBtn.addEventListener('click', () => {
      bauModal.classList.remove('active');
      document.body.style.overflow = 'auto';
    });

    bauModal.addEventListener('click', (e) => {
      if (e.target === bauModal) {
        bauModal.classList.remove('active');
        document.body.style.overflow = 'auto';
      }
    });
  }

  // Envio Etapa 1: Login
  if (bauForm) {
    bauForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      const nome = document.getElementById('bauLoginNome').value;
      const senha = bauSenhaInput.value;

      bauFeedback.style.color = '#703893';
      bauFeedback.textContent = '🔮 Consultando os pergaminhos da guilda...';
      bauSubmitBtn.disabled = true;

      try {
        const apiUrl = atob(ENCODED_API_URL);

        const response = await fetch(apiUrl, {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ acao: 'login', login: nome, senha: senha })
        });

        const resultado = await response.json();

        if (resultado.autorizado) {
          if (resultado.primeiroAcesso) {
            // Guarda dados temporários e troca para a tela de criar senha
            tempLoginNome = nome;
            tempLoginEmail = senha;

            bauModalTitle.textContent = "Primeiro Acesso! ✨";
            bauModalSubtitle.textContent = "Crie uma senha pessoal de exatos 8 dígitos para seus próximos acessos:";
            
            bauForm.style.display = 'none';
            bauNewPassForm.style.display = 'flex';
            bauNewPassInput.focus();
          } else {
            // Acesso normal com senha já cadastrada
            bauFeedback.style.color = '#2e8b57';
            bauFeedback.textContent = '✨ Acesso liberado! Abrindo o Baú...';
            if (typeof playMagicSound === 'function') playMagicSound();

            sessionStorage.setItem('fazDeContaVipToken', resultado.token);

            setTimeout(() => {
              window.location.href = resultado.destino;
            }, 800);
          }
        } else {
          bauFeedback.style.color = '#d9534f';
          bauFeedback.textContent = '❌ ' + (resultado.mensagem || 'Dados inválidos.');
          bauSubmitBtn.disabled = false;
        }
      } catch (err) {
        bauFeedback.style.color = '#d9534f';
        bauFeedback.textContent = '❌ Erro de conexão. Tente novamente.';
        bauSubmitBtn.disabled = false;
      }
    });
  }

  // Envio Etapa 2: Salvar Nova Senha de 8 Dígitos
  if (bauNewPassForm) {
    bauNewPassForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const novaSenha = bauNewPassInput.value.trim();
      const confirmaSenha = bauConfirmPassInput.value.trim();

      if (novaSenha.length !== 8) {
        bauNewPassFeedback.style.color = '#d9534f';
        bauNewPassFeedback.textContent = '❌ A senha precisa ter exatamente 8 dígitos.';
        return;
      }

      if (novaSenha !== confirmaSenha) {
        bauNewPassFeedback.style.color = '#d9534f';
        bauNewPassFeedback.textContent = '❌ As duas senhas não são iguais.';
        return;
      }

      bauNewPassFeedback.style.color = '#703893';
      bauNewPassFeedback.textContent = '📜 Registrando sua nova senha no livro da guilda...';
      bauSaveNewPassBtn.disabled = true;

      try {
        const apiUrl = atob(ENCODED_API_URL);

        const response = await fetch(apiUrl, {
          method: 'POST',
          redirect: 'follow',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            acao: 'definirSenha',
            login: tempLoginNome,
            email: tempLoginEmail,
            novaSenha: novaSenha
          })
        });

        const resultado = await response.json();

        if (resultado.sucesso) {
          bauNewPassFeedback.style.color = '#2e8b57';
          bauNewPassFeedback.textContent = '✨ Senha salva com sucesso! Abrindo o Baú...';
          if (typeof playMagicSound === 'function') playMagicSound();

          sessionStorage.setItem('fazDeContaVipToken', resultado.token);

          setTimeout(() => {
            window.location.href = resultado.destino;
          }, 900);
        } else {
          bauNewPassFeedback.style.color = '#d9534f';
          bauNewPassFeedback.textContent = '❌ ' + (resultado.mensagem || 'Erro ao salvar senha.');
          bauSaveNewPassBtn.disabled = false;
        }
      } catch (err) {
        bauNewPassFeedback.style.color = '#d9534f';
        bauNewPassFeedback.textContent = '❌ Erro de conexão ao salvar senha.';
        bauSaveNewPassBtn.disabled = false;
      }
    });
  }
});