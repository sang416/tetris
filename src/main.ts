enum BlockType {
  I = 0,
  J = 1,
  L = 2,
  O = 3,
  S = 4,
  Z = 5
}

class Tetris {
  private readonly COLS: number = 10;
  private readonly ROWS: number = 15;
  // 자동 낙하 속도(ms): 레벨 1에서 시작해 레벨마다 SPEED_STEP씩 빨라지고 MIN_SPEED보다 빨라지지 않음
  private readonly INITIAL_SPEED: number = 700;
  private readonly SPEED_STEP: number = 100;
  private readonly MIN_SPEED: number = 100;
  private readonly TETROMINOS: number[][][][] = [
    // I
    [
      [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
      [[0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0], [0, 0, 1, 0]],
      [[0, 0, 0, 0], [0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0]],
      [[0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0], [0, 1, 0, 0]]
    ],
    // J
    [
      [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 1], [0, 1, 0], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 1], [0, 0, 1]],
      [[0, 1, 0], [0, 1, 0], [1, 1, 0]]
    ],
    // L
    [
      [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 0], [0, 1, 1]],
      [[0, 0, 0], [1, 1, 1], [1, 0, 0]],
      [[1, 1, 0], [0, 1, 0], [0, 1, 0]]
    ],
    // O
    [
      [[0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]],
      [[0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]],
      [[0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]],
      [[0, 1, 1, 0], [0, 1, 1, 0], [0, 0, 0, 0]]
    ],
    // S
    [
      [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
      [[0, 1, 0], [0, 1, 1], [0, 0, 1]],
      [[0, 0, 0], [0, 1, 1], [1, 1, 0]],
      [[1, 0, 0], [1, 1, 0], [0, 1, 0]]
    ],
    // Z
    [
      [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
      [[0, 0, 1], [0, 1, 1], [0, 1, 0]],
      [[0, 0, 0], [1, 1, 0], [0, 1, 1]],
      [[0, 1, 0], [1, 1, 0], [1, 0, 0]]
    ]
  ];

  private board: number[][];
  private tetrisBoard: HTMLElement;
  private nextPieceElement: HTMLElement;
  private scoreElement: HTMLElement;
  private levelElement: HTMLElement;
  private startButton: HTMLElement;
  private pauseButton: HTMLElement;
  
  private currentPiece: { type: BlockType, rotation: number, x: number, y: number };
  private nextPiece: BlockType;
  private score: number;
  private level: number;
  private gameInterval: number | null = null;
  private isPaused: boolean;
  private isGameOver: boolean;
  private speedDelay: number;

  constructor() {
    this.tetrisBoard = document.getElementById('tetris-board')!;
    this.nextPieceElement = document.getElementById('next-piece')!;
    this.scoreElement = document.getElementById('score')!;
    this.levelElement = document.getElementById('level')!;
    this.startButton = document.getElementById('start-button')!;
    this.pauseButton = document.getElementById('pause-button')!;

    this.board = Array(this.ROWS).fill(null).map(() => Array(this.COLS).fill(0));
    this.score = 0;
    this.level = 1;
    this.isPaused = false;
    this.isGameOver = false;
    this.speedDelay = this.INITIAL_SPEED;
    
    this.nextPiece = this.getRandomPiece();
    this.currentPiece = this.createNewPiece();
    
    this.initBoard();
    this.initNextPieceBoard();
    this.bindEvents();
  }

  private initBoard(): void {
    this.tetrisBoard.innerHTML = '';
    for (let row = 0; row < this.ROWS; row++) {
      for (let col = 0; col < this.COLS; col++) {
        const cell = document.createElement('div');
        cell.className = 'tetris-cell';
        cell.dataset.row = row.toString();
        cell.dataset.col = col.toString();
        this.tetrisBoard.appendChild(cell);
      }
    }
  }

  private initNextPieceBoard(): void {
    this.nextPieceElement.innerHTML = '';
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cell = document.createElement('div');
        cell.className = 'next-piece-cell';
        this.nextPieceElement.appendChild(cell);
      }
    }
  }

  private bindEvents(): void {
    // 클릭 후 버튼에서 포커스를 빼서, 스페이스바가 버튼을 다시 누르는 것(=게임 리셋)을 막는다
    this.startButton.addEventListener('click', () => {
      this.startButton.blur();
      this.startGame();
    });
    this.pauseButton.addEventListener('click', () => {
      this.pauseButton.blur();
      this.togglePause();
    });

    const gameKeys = [' ', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'];

    // 스페이스바 keyup 시 포커스된 버튼이 클릭되는 기본 동작도 막는다
    document.addEventListener('keyup', (e) => {
      if (gameKeys.indexOf(e.key) !== -1) e.preventDefault();
    });

    document.addEventListener('keydown', (e) => {
      // 페이지 스크롤, 버튼 클릭 등 브라우저 기본 동작 방지
      if (gameKeys.indexOf(e.key) !== -1) e.preventDefault();
      if (this.isPaused || this.isGameOver) return;

      switch (e.key) {
        case 'ArrowLeft':
          this.moveLeft();
          break;
        case 'ArrowRight':
          this.moveRight();
          break;
        case 'ArrowDown':
          this.softDrop();
          break;
        case 'ArrowUp':
          this.rotate();
          break;
        case ' ':
          this.dropDown();
          break;
      }
    });

    // 터치 이벤트 처리
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    this.tetrisBoard.addEventListener('touchstart', (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      // 이전 터치의 끝 좌표가 남아 탭이 스와이프로 인식되지 않도록 초기화
      touchEndX = touchStartX;
      touchEndY = touchStartY;
    }, { passive: true });

    this.tetrisBoard.addEventListener('touchmove', (e) => {
      touchEndX = e.touches[0].clientX;
      touchEndY = e.touches[0].clientY;
    }, { passive: true });

    this.tetrisBoard.addEventListener('touchend', (e) => {
      if (this.isGameOver || this.isPaused) return;

      const deltaX = touchEndX - touchStartX;
      const deltaY = touchEndY - touchStartY;

      // 최소 스와이프 거리 설정
      const minSwipeDistance = 30;

      // 수평 스와이프
      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        if (Math.abs(deltaX) > minSwipeDistance) {
          if (deltaX > 0) {
            this.moveRight();
          } else {
            this.moveLeft();
          }
        }
      }
      // 수직 스와이프
      else {
        if (Math.abs(deltaY) > minSwipeDistance) {
          if (deltaY > 0) {
            this.softDrop();
          } else {
            this.rotate();
          }
        }
      }
    }, { passive: true });

    // 더블 탭으로 즉시 떨어뜨리기
    let lastTap = 0;
    this.tetrisBoard.addEventListener('touchend', (e) => {
      if (this.isGameOver || this.isPaused) return;

      // 스와이프는 탭으로 치지 않음 (빠르게 두 번 스와이프하면 즉시 떨어지는 문제 방지)
      if (Math.abs(touchEndX - touchStartX) > 10 || Math.abs(touchEndY - touchStartY) > 10) {
        lastTap = 0;
        return;
      }
      
      const currentTime = new Date().getTime();
      const tapLength = currentTime - lastTap;
      if (tapLength < 500 && tapLength > 0) {
        this.dropDown();
      }
      lastTap = currentTime;
    }, { passive: true });
  }

  private getRandomPiece(): BlockType {
    return Math.floor(Math.random() * Object.keys(BlockType).length / 2) as BlockType;
  }

  private createNewPiece(): { type: BlockType, rotation: number, x: number, y: number } {
    const type = this.nextPiece;
    this.nextPiece = this.getRandomPiece();
    
    return {
      type,
      rotation: 0,
      x: Math.floor((this.COLS - this.TETROMINOS[type][0][0].length) / 2),
      y: 0
    };
  }

  private drawBoard(): void {
    const cells = this.tetrisBoard.querySelectorAll('.tetris-cell');
    
    // 보드 초기화
    cells.forEach(cell => {
      cell.className = 'tetris-cell';
    });
    
    // 고정된 블록 그리기
    for (let row = 0; row < this.ROWS; row++) {
      for (let col = 0; col < this.COLS; col++) {
        if (this.board[row][col] > 0) {
          const cellIndex = row * this.COLS + col;
          cells[cellIndex].classList.add(`block-color-${this.board[row][col]}`);
        }
      }
    }
    
    // 현재 움직이는 블록 그리기
    if (this.currentPiece) {
      const piece = this.TETROMINOS[this.currentPiece.type][this.currentPiece.rotation];
      const pieceSize = piece.length;
      
      for (let row = 0; row < pieceSize; row++) {
        for (let col = 0; col < piece[row].length; col++) {
          if (piece[row][col]) {
            const boardRow = this.currentPiece.y + row;
            const boardCol = this.currentPiece.x + col;
            
            if (boardRow >= 0 && boardRow < this.ROWS && boardCol >= 0 && boardCol < this.COLS) {
              const cellIndex = boardRow * this.COLS + boardCol;
              cells[cellIndex].classList.add(`block-color-${this.currentPiece.type + 1}`);
            }
          }
        }
      }
    }
  }

  private drawNextPiece(): void {
    const cells = this.nextPieceElement.querySelectorAll('.next-piece-cell');
    
    // 다음 블록 보드 초기화
    cells.forEach(cell => {
      cell.className = 'next-piece-cell';
    });
    
    const piece = this.TETROMINOS[this.nextPiece][0];
    const pieceSize = piece.length;
    
    for (let row = 0; row < pieceSize; row++) {
      for (let col = 0; col < piece[row].length; col++) {
        if (piece[row][col]) {
          const cellIndex = row * 4 + col;
          cells[cellIndex].classList.add(`block-color-${this.nextPiece + 1}`);
        }
      }
    }
  }

  private isCollision(x: number, y: number, rotation: number): boolean {
    const piece = this.TETROMINOS[this.currentPiece.type][rotation];
    const pieceSize = piece.length;
    
    for (let row = 0; row < pieceSize; row++) {
      for (let col = 0; col < piece[row].length; col++) {
        if (piece[row][col]) {
          const boardRow = y + row;
          const boardCol = x + col;
          
          // 벽이나 바닥과 충돌
          if (
            boardCol < 0 || 
            boardCol >= this.COLS || 
            boardRow >= this.ROWS || 
            (boardRow >= 0 && this.board[boardRow][boardCol])
          ) {
            return true;
          }
        }
      }
    }
    
    return false;
  }

  private moveLeft(): void {
    if (!this.isCollision(this.currentPiece.x - 1, this.currentPiece.y, this.currentPiece.rotation)) {
      this.currentPiece.x--;
      this.drawBoard();
    }
  }

  private moveRight(): void {
    if (!this.isCollision(this.currentPiece.x + 1, this.currentPiece.y, this.currentPiece.rotation)) {
      this.currentPiece.x++;
      this.drawBoard();
    }
  }

  private moveDown(): boolean {
    if (!this.isCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.rotation)) {
      this.currentPiece.y++;
      this.drawBoard();
      return true;
    } else {
      this.lockPiece();
      return false;
    }
  }

  // 빠르게 내리기: 바닥에 닿아도 바로 고정하지 않고, 다음 중력 틱에서 고정되도록 해
  // 바닥에 닿은 뒤에도 좌우 이동/회전할 시간을 준다.
  private softDrop(): void {
    if (!this.isCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.rotation)) {
      this.currentPiece.y++;
      this.drawBoard();
    }
    // 이동 후(또는 이미) 바닥에 닿아 있으면 바로 고정
    if (this.isCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.rotation)) {
      this.lockPiece();
    }
  }

  private rotate(): void {
    const nextRotation = (this.currentPiece.rotation + 1) % 4;
    if (!this.isCollision(this.currentPiece.x, this.currentPiece.y, nextRotation)) {
      this.currentPiece.rotation = nextRotation;
      this.drawBoard();
    }
  }

  // 즉시 떨어뜨리기: 바닥까지 내리되 바로 고정하지 않는다.
  // 중력 타이머를 다시 시작해 바닥에 닿은 블럭이 한 틱 동안 보이고,
  // 그동안 좌우 이동/회전도 할 수 있게 한 뒤 다음 틱에서 고정한다.
  private dropDown(): void {
    while (!this.isCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.rotation)) {
      this.currentPiece.y++;
    }
    // 이동 후(또는 이미) 바닥에 닿아 있으면 바로 고정
    if (this.isCollision(this.currentPiece.x, this.currentPiece.y + 1, this.currentPiece.rotation)) {
      this.lockPiece();
    }
    this.drawBoard();
    this.restartGravity();
  }

  private restartGravity(): void {
    if (this.gameInterval) {
      clearInterval(this.gameInterval);
      this.gameInterval = window.setInterval(() => this.gameLoop(), this.speedDelay);
    }
  }

  private lockPiece(): void {
    const piece = this.TETROMINOS[this.currentPiece.type][this.currentPiece.rotation];
    const pieceSize = piece.length;
    
    for (let row = 0; row < pieceSize; row++) {
      for (let col = 0; col < piece[row].length; col++) {
        if (piece[row][col]) {
          const boardRow = this.currentPiece.y + row;
          const boardCol = this.currentPiece.x + col;
          
          if (boardRow >= 0 && boardRow < this.ROWS && boardCol >= 0 && boardCol < this.COLS) {
            this.board[boardRow][boardCol] = this.currentPiece.type + 1;
          }
        }
      }
    }
    
    this.clearRows();
    this.currentPiece = this.createNewPiece();
    this.drawNextPiece();
    
    if (this.isCollision(this.currentPiece.x, this.currentPiece.y, this.currentPiece.rotation)) {
      this.gameOver();
    }

    this.drawBoard();
  }

  private clearRows(): void {
    let rowsCleared = 0;
    for (let row = this.ROWS - 1; row >= 0; row--) {
      if (this.board[row].every(cell => cell !== 0)) {
        // 행 제거
        this.board.splice(row, 1);
        // 맨 위에 새 행 추가
        this.board.unshift(Array(this.COLS).fill(0));
        rowsCleared++;
        console.log("rowsCleared :", rowsCleared);
        row++; // 내려온 행을 다시 검사
      }
    }
    
    if (rowsCleared > 0) {
      this.updateScore(rowsCleared);
    }
  }

  private updateScore(rowsCleared: number): void {
    const points = [0, 100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600, 51200, 102400];
    this.score += points[rowsCleared] * this.level;
    this.scoreElement.textContent = this.score.toString();
    
    // 레벨 업
    const newLevel = Math.floor(this.score / 1000) + 1;
    if (newLevel > this.level) {
      this.level = newLevel;
      this.levelElement.textContent = this.level.toString();
      this.speedDelay = Math.max(this.MIN_SPEED, this.INITIAL_SPEED - (this.level - 1) * this.SPEED_STEP);
      
      // 게임 속도 조정
      if (this.gameInterval) {
        clearInterval(this.gameInterval);
        this.gameInterval = window.setInterval(() => this.gameLoop(), this.speedDelay);
      }
    }
  }

  private gameLoop(): void {
    // console.log("this.gameInterval :", this.gameInterval);
    if (!this.isPaused && !this.isGameOver) {
      this.moveDown();
    }
  }

  private startGame(): void {
    console.log("Start button clicked");
    console.log("gameInterval :", this.gameInterval);
    console.log("this.speedDelay :", this.speedDelay);

    if (this.isGameOver) {
      this.resetGame();
    }
    
    if (!this.gameInterval) {
      console.log("gameInterval is null");
      console.log("this.speedDelay :", this.speedDelay);
      this.gameInterval = window.setInterval(() => this.gameLoop(), this.speedDelay);
      this.startButton.textContent = '재시작';
    } else {
      this.resetGame();
    }
  }

  private resetGame(): void {
    this.board = Array(this.ROWS).fill(null).map(() => Array(this.COLS).fill(0));
    this.score = 0;
    this.level = 1;
    this.isPaused = false;
    this.isGameOver = false;
    this.speedDelay = this.INITIAL_SPEED;
    
    this.scoreElement.textContent = '0';
    this.levelElement.textContent = '1';
    
    this.nextPiece = this.getRandomPiece();
    this.currentPiece = this.createNewPiece();
    
    // 게임 오버 메시지 제거
    const gameOverMessage = document.querySelector('.game-over');
    if (gameOverMessage) {
      gameOverMessage.remove();
    }
    
    this.drawBoard();
    this.drawNextPiece();

    // 재시작 시 이전 레벨의 빠른 타이머가 남지 않도록 초기 속도로 다시 시작
    this.restartGravity();
  }

  private togglePause(): void {
    this.isPaused = !this.isPaused;
    this.pauseButton.textContent = this.isPaused ? '계속하기' : '일시정지';
  }

  private gameOver(): void {
    this.isGameOver = true;
    if (this.gameInterval) {
      clearInterval(this.gameInterval);
      this.gameInterval = null;
    }
    
    const gameOverMessage = document.createElement('div');
    gameOverMessage.className = 'game-over';
    gameOverMessage.textContent = '게임 오버!';
    this.tetrisBoard.parentElement?.appendChild(gameOverMessage);
    
    this.startButton.textContent = '새 게임';
  }
}

// 페이지 로드 시 테트리스 게임 초기화
document.addEventListener('DOMContentLoaded', () => {
  new Tetris();
});
