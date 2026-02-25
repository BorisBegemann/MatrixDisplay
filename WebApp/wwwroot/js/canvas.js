// Please see documentation at https://learn.microsoft.com/aspnet/core/client-side/bundling-and-minification
// for details on configuring this project to bundle and minify static web assets.
var canvas, ctx, flag = false,
    prevX = 0,
    currX = 0,
    prevY = 0,
    currY = 0,
    dot_flag = false;

var currentTool = 'draw'; // 'draw', 'text', 'select', 'image'
var currentColor = 'white';
var currentFont = 'Arial';
var currentFontSize = 16;
var currentBrushSize = 2;
var currentThreshold = 128;
var canvasBeforeThreshold = null;

// Image placement variables
var placingImage = null;
var imageX = 0, imageY = 0;
var imageScale = 1;
var isDraggingImage = false;
var imageDragOffset = {x: 0, y: 0};
var canvasBeforeImage = null;

// Selection variables
var selectionStart = null;
var selectionEnd = null;
var isSelecting = false;
var canvasBeforeSelection = null;
var isDraggingSelection = false;
var isResizingSelection = false;
var selectionDragOffset = {x: 0, y: 0};
var resizeHandle = null; // 'nw', 'ne', 'sw', 'se'

function init() {
    canvas = document.getElementById('can');
    ctx = canvas.getContext("2d");
    w = canvas.width;
    h = canvas.height;
    
    ctx.fillStyle = "darkblue";
    ctx.fillRect(0, 0, w, h);
    
    canvas.addEventListener("mousemove", function (e) {
        findPosition('move', e)
    }, false);
    canvas.addEventListener("mousedown", function (e) {
        findPosition('down', e)
    }, false);
    canvas.addEventListener("mouseup", function (e) {
        findPosition('up', e)
    }, false);
    canvas.addEventListener("mouseout", function (e) {
        findPosition('out', e)
    }, false);
    
    // Paste from clipboard
    document.addEventListener('paste', handlePaste);
}

function setTool(tool) {
    // If switching away from image tool while placing, confirm the image first
    if (currentTool === 'image' && tool !== 'image' && placingImage) {
        confirmImage();
    }
    currentTool = tool;
    // Reset states when switching tools
    if (tool !== 'image') {
        placingImage = null;
    }
    if (tool !== 'select') {
        // Clear selection and redraw canvas without selection rectangle
        if (selectionStart && selectionEnd && canvasBeforeSelection) {
            ctx.putImageData(canvasBeforeSelection, 0, 0);
        }
        selectionStart = null;
        selectionEnd = null;
        canvasBeforeSelection = null;
    }
    if (tool !== 'text') {
        // Confirm text when switching away
        if (placedText) {
            placedText = null;
            canvasBeforeText = null;
        }
    }
    if (tool !== 'threshold') {
        // Revert threshold when switching away
        if (canvasBeforeThreshold) {
            ctx.putImageData(canvasBeforeThreshold, 0, 0);
            canvasBeforeThreshold = null;
        }
    }
    updateToolIndicator();
}

function updateToolIndicator() {
    const indicator = document.getElementById('toolIndicator');
    if (indicator) {
        indicator.textContent = 'Current tool: ' + currentTool;
    }
}

function setColor(color) {
    currentColor = color;
}

function setFont(font) {
    currentFont = font;
}

function setFontSize(size) {
    currentFontSize = parseInt(size);
}

function setBrushSize(size) {
    currentBrushSize = parseInt(size);
}

// Handle paste from clipboard
function handlePaste(e) {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
            const blob = items[i].getAsFile();
            loadImageFromBlob(blob);
            break;
        }
    }
}

// Handle file upload
function handleImageUpload(input) {
    if (input.files && input.files[0]) {
        loadImageFromBlob(input.files[0]);
        input.value = ''; // Reset input so same file can be selected again
    }
}

function loadImageFromBlob(blob) {
    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            // Save canvas state before placing image
            canvasBeforeImage = ctx.getImageData(0, 0, w, h);
            placingImage = img;
            imageX = 0;
            imageY = 0;
            // Auto-scale to fit canvas height
            imageScale = Math.min(1, h / img.height, w / img.width);
            setTool('image');
            redrawWithImage();
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(blob);
}

function redrawWithImage() {
    if (placingImage && canvasBeforeImage) {
        // Restore canvas to state before image was placed
        ctx.putImageData(canvasBeforeImage, 0, 0);
        
        // Draw image preview
        ctx.globalAlpha = 0.8;
        ctx.drawImage(placingImage, imageX, imageY, 
            placingImage.width * imageScale, 
            placingImage.height * imageScale);
        ctx.globalAlpha = 1;
    }
}

function adjustImageScale(delta) {
    if (placingImage) {
        imageScale = Math.max(0.1, Math.min(3, imageScale + delta));
        redrawWithImage();
    }
}

function confirmImage() {
    if (placingImage && canvasBeforeImage) {
        // Restore background and draw final image
        ctx.putImageData(canvasBeforeImage, 0, 0);
        ctx.drawImage(placingImage, imageX, imageY,
            placingImage.width * imageScale,
            placingImage.height * imageScale);
        placingImage = null;
        canvasBeforeImage = null;
        setTool('draw');
    }
}

function cancelImage() {
    if (canvasBeforeImage) {
        ctx.putImageData(canvasBeforeImage, 0, 0);
    }
    placingImage = null;
    canvasBeforeImage = null;
    setTool('draw');
}

// Text placement variables
var placedText = null; // {text, x, y, font, size}
var isDraggingText = false;
var canvasBeforeText = null;

// Text insertion
function insertText() {
    const text = document.getElementById('textInput').value;
    if (!text) return;
    
    setTool('text');
    alert('Click on the canvas where you want to place the text');
}

function placeText(x, y) {
    const text = document.getElementById('textInput').value;
    if (!text) return;
    
    // Save canvas state before placing text
    if (!placedText) {
        canvasBeforeText = ctx.getImageData(0, 0, w, h);
    }
    
    placedText = {
        text: text,
        x: x,
        y: y,
        font: currentFont,
        size: currentFontSize
    };
    
    redrawWithText();
}

function redrawWithText() {
    if (placedText && canvasBeforeText) {
        ctx.putImageData(canvasBeforeText, 0, 0);
        ctx.font = placedText.size + 'px ' + placedText.font;
        ctx.fillStyle = currentColor;
        ctx.fillText(placedText.text, placedText.x, placedText.y);
    }
}

function updatePlacedText() {
    if (placedText) {
        placedText.text = document.getElementById('textInput').value;
        placedText.font = currentFont;
        placedText.size = currentFontSize;
        redrawWithText();
    }
}

function confirmText() {
    if (placedText && canvasBeforeText) {
        // Text is already drawn, just clear the state
        placedText = null;
        canvasBeforeText = null;
        setTool('draw');
    }
}

// Selection and fill
function drawSelectionRect() {
    if (selectionStart && selectionEnd) {
        var minX = Math.min(selectionStart.x, selectionEnd.x);
        var minY = Math.min(selectionStart.y, selectionEnd.y);
        var maxX = Math.max(selectionStart.x, selectionEnd.x);
        var maxY = Math.max(selectionStart.y, selectionEnd.y);
        var width = maxX - minX;
        var height = maxY - minY;
        
        ctx.strokeStyle = '#00ff00';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(minX, minY, width, height);
        ctx.setLineDash([]);
        
        // Draw resize handles
        ctx.fillStyle = '#00ff00';
        var hs = 6; // handle size
        ctx.fillRect(minX - hs/2, minY - hs/2, hs, hs); // nw
        ctx.fillRect(maxX - hs/2, minY - hs/2, hs, hs); // ne
        ctx.fillRect(minX - hs/2, maxY - hs/2, hs, hs); // sw
        ctx.fillRect(maxX - hs/2, maxY - hs/2, hs, hs); // se
    }
}

function isInsideSelection(x, y) {
    if (!selectionStart || !selectionEnd) return false;
    var minX = Math.min(selectionStart.x, selectionEnd.x);
    var minY = Math.min(selectionStart.y, selectionEnd.y);
    var maxX = Math.max(selectionStart.x, selectionEnd.x);
    var maxY = Math.max(selectionStart.y, selectionEnd.y);
    return x >= minX && x <= maxX && y >= minY && y <= maxY;
}

function getResizeHandle(x, y) {
    if (!selectionStart || !selectionEnd) return null;
    var minX = Math.min(selectionStart.x, selectionEnd.x);
    var minY = Math.min(selectionStart.y, selectionEnd.y);
    var maxX = Math.max(selectionStart.x, selectionEnd.x);
    var maxY = Math.max(selectionStart.y, selectionEnd.y);
    var hs = 8; // handle hit area
    
    if (Math.abs(x - minX) < hs && Math.abs(y - minY) < hs) return 'nw';
    if (Math.abs(x - maxX) < hs && Math.abs(y - minY) < hs) return 'ne';
    if (Math.abs(x - minX) < hs && Math.abs(y - maxY) < hs) return 'sw';
    if (Math.abs(x - maxX) < hs && Math.abs(y - maxY) < hs) return 'se';
    return null;
}

function resizeSelection(x, y) {
    var minX = Math.min(selectionStart.x, selectionEnd.x);
    var minY = Math.min(selectionStart.y, selectionEnd.y);
    var maxX = Math.max(selectionStart.x, selectionEnd.x);
    var maxY = Math.max(selectionStart.y, selectionEnd.y);
    
    if (resizeHandle === 'nw') {
        selectionStart = {x: x, y: y};
        selectionEnd = {x: maxX, y: maxY};
    } else if (resizeHandle === 'ne') {
        selectionStart = {x: minX, y: y};
        selectionEnd = {x: x, y: maxY};
    } else if (resizeHandle === 'sw') {
        selectionStart = {x: x, y: minY};
        selectionEnd = {x: maxX, y: y};
    } else if (resizeHandle === 'se') {
        selectionStart = {x: minX, y: minY};
        selectionEnd = {x: x, y: y};
    }
}

function setThreshold(value) {
    currentThreshold = parseInt(value);
    if (currentTool === 'threshold' && canvasBeforeThreshold) {
        applyThresholdPreview();
    }
}

function applyThresholdPreview() {
    if (!canvasBeforeThreshold) return;
    var imageData = new ImageData(
        new Uint8ClampedArray(canvasBeforeThreshold.data),
        canvasBeforeThreshold.width,
        canvasBeforeThreshold.height
    );
    var data = imageData.data;
    for (var i = 0; i < data.length; i += 4) {
        var r = data[i];
        var g = data[i + 1];
        var b = data[i + 2];
        if (r > currentThreshold && g > currentThreshold && b > currentThreshold) {
            data[i] = 255;
            data[i + 1] = 255;
            data[i + 2] = 255;
        } else {
            data[i] = 0;
            data[i + 1] = 0;
            data[i + 2] = 139;
        }
    }
    ctx.putImageData(imageData, 0, 0);
}

function activateThreshold() {
    canvasBeforeThreshold = ctx.getImageData(0, 0, w, h);
    setTool('threshold');
    applyThresholdPreview();
}

function confirmThreshold() {
    canvasBeforeThreshold = null;
    setTool('draw');
}

function applyThreshold() {
    var imageData = ctx.getImageData(0, 0, w, h);
    var data = imageData.data;
    for (var i = 0; i < data.length; i += 4) {
        var r = data[i];
        var g = data[i + 1];
        var b = data[i + 2];
        if (r > currentThreshold && g > currentThreshold && b > currentThreshold) {
            data[i] = 255;
            data[i + 1] = 255;
            data[i + 2] = 255;
        } else {
            data[i] = 0;
            data[i + 1] = 0;
            data[i + 2] = 139;
        }
    }
    ctx.putImageData(imageData, 0, 0);
}

function applyInvert() {
    var imageData = ctx.getImageData(0, 0, w, h);
    var data = imageData.data;
    for (var i = 0; i < data.length; i += 4) {
        data[i] = 255 - data[i];
        data[i + 1] = 255 - data[i + 1];
        data[i + 2] = 255 - data[i + 2];
    }
    ctx.putImageData(imageData, 0, 0);
}

function fillSelection(color) {
    if (selectionStart && selectionEnd) {
        // Restore canvas without selection rect, then fill
        if (canvasBeforeSelection) {
            ctx.putImageData(canvasBeforeSelection, 0, 0);
        }
        ctx.fillStyle = color;
        ctx.fillRect(
            Math.min(selectionStart.x, selectionEnd.x),
            Math.min(selectionStart.y, selectionEnd.y),
            Math.abs(selectionEnd.x - selectionStart.x),
            Math.abs(selectionEnd.y - selectionStart.y)
        );
        // Save new canvas state and redraw selection
        canvasBeforeSelection = ctx.getImageData(0, 0, w, h);
        drawSelectionRect();
    } else {
        // No selection - fill entire canvas
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
    }
}

function draw() {
    ctx.beginPath();
    ctx.moveTo(prevX, prevY);
    ctx.lineTo(currX, currY);
    ctx.strokeStyle = currentColor;
    ctx.lineWidth = currentBrushSize;
    ctx.stroke();
    ctx.closePath();
}

function erase() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "darkblue";
    ctx.fillRect(0, 0, w, h);
    placingImage = null;
    selectionStart = null;
    selectionEnd = null;
}

function save() {
    const data = new FormData();
    data.append('image', canvas.toDataURL());
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '?handler=save', true);
    xhr.onload = function () {
        console.log(this.responseText);
    };
    xhr.send(data);
}

function send() {
    const data = new FormData();
    data.append('image', canvas.toDataURL());
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '?handler=send', true);
    xhr.onload = function () {
        console.log(this.responseText);
    };
    xhr.send(data);
}

function findPosition(res, e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top) * scaleY);
    
    if (currentTool === 'image' && placingImage) {
        if (res === 'down') {
            isDraggingImage = true;
            imageDragOffset = {x: x - imageX, y: y - imageY};
        }
        if (res === 'up' || res === 'out') {
            isDraggingImage = false;
        }
        if (res === 'move' && isDraggingImage) {
            imageX = x - imageDragOffset.x;
            imageY = y - imageDragOffset.y;
            redrawWithImage();
        }
        return;
    }
    
    if (currentTool === 'text') {
        if (res === 'down') {
            if (placedText) {
                // Check if clicking on existing text to drag it
                ctx.font = placedText.size + 'px ' + placedText.font;
                const textWidth = ctx.measureText(placedText.text).width;
                const textHeight = placedText.size;
                if (x >= placedText.x && x <= placedText.x + textWidth &&
                    y >= placedText.y - textHeight && y <= placedText.y) {
                    isDraggingText = true;
                } else {
                    // Place text at new position
                    placedText.x = x;
                    placedText.y = y;
                    redrawWithText();
                }
            } else {
                placeText(x, y);
            }
            // Keep text tool active - don't switch tools
            currentTool = 'text';
        }
        if (res === 'up' || res === 'out') {
            isDraggingText = false;
        }
        if (res === 'move' && isDraggingText && placedText) {
            placedText.x = x;
            placedText.y = y;
            redrawWithText();
        }
        return;
    }
    
    if (currentTool === 'select') {
        if (res === 'down') {
            // Check if clicking on resize handle
            var handle = getResizeHandle(x, y);
            if (handle) {
                isResizingSelection = true;
                resizeHandle = handle;
            } else if (isInsideSelection(x, y)) {
                // Start dragging existing selection
                isDraggingSelection = true;
                var minX = Math.min(selectionStart.x, selectionEnd.x);
                var minY = Math.min(selectionStart.y, selectionEnd.y);
                selectionDragOffset = {x: x - minX, y: y - minY};
            } else if (!selectionStart || !selectionEnd) {
                // Start new selection only if none exists
                canvasBeforeSelection = ctx.getImageData(0, 0, w, h);
                selectionStart = {x: x, y: y};
                selectionEnd = {x: x, y: y};
                isSelecting = true;
            }
        }
        if (res === 'move') {
            if (isSelecting) {
                selectionEnd = {x: x, y: y};
                if (canvasBeforeSelection) {
                    ctx.putImageData(canvasBeforeSelection, 0, 0);
                }
                drawSelectionRect();
            } else if (isDraggingSelection && selectionStart && selectionEnd) {
                var width = Math.abs(selectionEnd.x - selectionStart.x);
                var height = Math.abs(selectionEnd.y - selectionStart.y);
                var newX = x - selectionDragOffset.x;
                var newY = y - selectionDragOffset.y;
                selectionStart = {x: newX, y: newY};
                selectionEnd = {x: newX + width, y: newY + height};
                if (canvasBeforeSelection) {
                    ctx.putImageData(canvasBeforeSelection, 0, 0);
                }
                drawSelectionRect();
            } else if (isResizingSelection && selectionStart && selectionEnd) {
                resizeSelection(x, y);
                if (canvasBeforeSelection) {
                    ctx.putImageData(canvasBeforeSelection, 0, 0);
                }
                drawSelectionRect();
            }
        }
        if (res === 'up' || res === 'out') {
            if (isSelecting) {
                selectionEnd = {x: x, y: y};
                if (canvasBeforeSelection) {
                    ctx.putImageData(canvasBeforeSelection, 0, 0);
                }
                drawSelectionRect();
            }
            isSelecting = false;
            isDraggingSelection = false;
            isResizingSelection = false;
            resizeHandle = null;
        }
        return;
    }
    
    // Default draw tool
    if (res === 'down') {
        prevX = currX;
        prevY = currY;
        currX = x;
        currY = y;
        flag = true;
        dot_flag = true;
        if (dot_flag) {
            ctx.beginPath();
            ctx.fillStyle = currentColor;
            ctx.fillRect(currX, currY, 2, 2);
            ctx.closePath();
            dot_flag = false;
        }
    }
    if (res === 'up' || res === "out") {
        flag = false;
    }
    if (res === 'move') {
        if (flag) {
            prevX = currX;
            prevY = currY;
            currX = x;
            currY = y;
            draw();
        }
    }
}
