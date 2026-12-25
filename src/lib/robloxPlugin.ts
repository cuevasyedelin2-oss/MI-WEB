import { Model3DBlueprint, ModelPartShape } from '../types';

function escapeLuaString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
}

export function buildRobloxPluginLua(options: {
  serverOrigin: string;
  sessionId: string;
  pairingToken: string;
}): string {
  const safeOrigin = escapeLuaString(options.serverOrigin.replace(/\/+$/, ''));
  const safeSession = escapeLuaString(options.sessionId);
  const safeToken = escapeLuaString(options.pairingToken);

  return `--[[
  API STUDIOS · Plugin Puente para Roblox Studio
  Instalación:
    1. Guarda este archivo como "APIStudiosBridge.server.lua" en tu carpeta de plugins:
       - Windows: %LOCALAPPDATA%\\Roblox\\Plugins
       - Mac: ~/Documents/Roblox/Plugins
    2. En Roblox Studio activa: Home > Game Settings > Security > Allow HTTP Requests.
    3. Pulsa el botón "Puente IA" en la barra de Plugins para conectar con tu página.
--]]

local HttpService = game:GetService("HttpService")
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local SERVER_URL = "${safeOrigin}"
local SESSION_ID = "${safeSession}"
local BRIDGE_TOKEN = "${safeToken}"
local POLL_INTERVAL = 2.5

local toolbar = plugin:CreateToolbar("API STUDIOS")
local toggleBtn = toolbar:CreateButton(
  "Puente IA",
  "Conectar Roblox Studio con API STUDIOS",
  ""
)

local widgetInfo = DockWidgetPluginGuiInfo.new(
  Enum.InitialDockState.Right,
  false,
  false,
  260,
  200,
  220,
  160
)
local widget = plugin:CreateDockWidgetPluginGui("APIStudiosBridgeWidget", widgetInfo)
widget.Title = "API STUDIOS · Puente"

local bg = Instance.new("Frame")
bg.Size = UDim2.new(1, 0, 1, 0)
bg.BackgroundColor3 = Color3.fromRGB(11, 18, 32)
bg.BorderSizePixel = 0
bg.Parent = widget

local statusLabel = Instance.new("TextLabel")
statusLabel.Size = UDim2.new(1, -20, 0, 36)
statusLabel.Position = UDim2.new(0, 10, 0, 12)
statusLabel.BackgroundTransparency = 1
statusLabel.TextColor3 = Color3.fromRGB(125, 211, 252)
statusLabel.TextSize = 14
statusLabel.Font = Enum.Font.GothamBold
statusLabel.TextXAlignment = Enum.TextXAlignment.Left
statusLabel.Text = "Estado: Desconectado"
statusLabel.Parent = bg

local infoLabel = Instance.new("TextLabel")
infoLabel.Size = UDim2.new(1, -20, 0, 56)
infoLabel.Position = UDim2.new(0, 10, 0, 48)
infoLabel.BackgroundTransparency = 1
infoLabel.TextColor3 = Color3.fromRGB(203, 213, 225)
infoLabel.TextSize = 12
infoLabel.Font = Enum.Font.Gotham
infoLabel.TextWrapped = true
infoLabel.TextXAlignment = Enum.TextXAlignment.Left
infoLabel.TextYAlignment = Enum.TextYAlignment.Top
infoLabel.Text = "Sesión: " .. SESSION_ID .. "\\nActiva el puente para recibir órdenes desde la web."
infoLabel.Parent = bg

local runToggle = Instance.new("TextButton")
runToggle.Size = UDim2.new(1, -20, 0, 34)
runToggle.Position = UDim2.new(0, 10, 0, 114)
runToggle.BackgroundColor3 = Color3.fromRGB(2, 132, 199)
runToggle.TextColor3 = Color3.fromRGB(255, 255, 255)
runToggle.Font = Enum.Font.GothamBold
runToggle.TextSize = 13
runToggle.Text = "Conectar puente"
runToggle.BorderSizePixel = 0
runToggle.Parent = bg

local active = false

local function sendResult(commandId, ok, message)
  pcall(function()
    HttpService:RequestAsync({
      Url = SERVER_URL .. "/api/roblox/result",
      Method = "POST",
      Headers = {
        ["Content-Type"] = "application/json",
        ["x-session-id"] = SESSION_ID,
        ["x-bridge-token"] = BRIDGE_TOKEN,
      },
      Body = HttpService:JSONEncode({
        commandId = commandId,
        ok = ok,
        message = tostring(message or ""),
      }),
    })
  end)
end

local function executeOrder(cmd)
  if not cmd or type(cmd.luauCode) ~= "string" then
    return
  end
  infoLabel.Text = "Ejecutando: " .. tostring(cmd.title or "Orden")
  local fn, compileErr = loadstring(cmd.luauCode)
  if not fn then
    sendResult(cmd.id, false, "Error de sintaxis: " .. tostring(compileErr))
    infoLabel.Text = "Error: " .. tostring(compileErr)
    return
  end

  ChangeHistoryService:SetWaypoint("API STUDIOS - Antes: " .. tostring(cmd.title or "Orden"))
  local ok, runErr = pcall(fn)
  ChangeHistoryService:SetWaypoint("API STUDIOS - Despues: " .. tostring(cmd.title or "Orden"))

  if ok then
    sendResult(cmd.id, true, "Ejecutado en Roblox Studio: " .. tostring(cmd.title or "Orden"))
    infoLabel.Text = "Listo: " .. tostring(cmd.title or "Orden")
  else
    sendResult(cmd.id, false, "Error de ejecucion: " .. tostring(runErr))
    infoLabel.Text = "Error: " .. tostring(runErr)
  end
end

local function pollLoop()
  while active do
    local ok, response = pcall(function()
      return HttpService:RequestAsync({
        Url = SERVER_URL .. "/api/roblox/poll",
        Method = "GET",
        Headers = {
          ["x-session-id"] = SESSION_ID,
          ["x-bridge-token"] = BRIDGE_TOKEN,
        },
      })
    end)

    if ok and response and response.Success then
      statusLabel.Text = "Estado: Conectado"
      local decodedOk, data = pcall(function()
        return HttpService:JSONDecode(response.Body)
      end)
      if decodedOk and data and data.command then
        executeOrder(data.command)
      end
    else
      statusLabel.Text = "Estado: Reintentando..."
    end

    task.wait(POLL_INTERVAL)
  end
  statusLabel.Text = "Estado: Desconectado"
end

runToggle.MouseButton1Click:Connect(function()
  active = not active
  if active then
    runToggle.Text = "Desconectar"
    runToggle.BackgroundColor3 = Color3.fromRGB(225, 29, 72)
    task.spawn(pollLoop)
  else
    runToggle.Text = "Conectar puente"
    runToggle.BackgroundColor3 = Color3.fromRGB(2, 132, 199)
  end
end)

toggleBtn.Click:Connect(function()
  widget.Enabled = not widget.Enabled
end)
`;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
    : clean.padEnd(6, '8');
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 148,
    Number.isFinite(g) ? g : 163,
    Number.isFinite(b) ? b : 184,
  ];
}

function mapShapeToRoblox(shape: ModelPartShape): string {
  switch (shape) {
    case 'sphere':
    case 'dodecahedron':
    case 'icosahedron':
    case 'octahedron':
      return 'Enum.PartType.Ball';
    case 'cylinder':
    case 'capsule':
      return 'Enum.PartType.Cylinder';
    case 'cone':
      return 'Enum.PartType.Wedge';
    default:
      return 'Enum.PartType.Block';
  }
}

export function blueprintToLuauScript(blueprint: Model3DBlueprint, scaleStuds = 3): string {
  const safeName = escapeLuaString(blueprint.title || 'ModeloAPIStudios');
  const lines: string[] = [
    `-- Modelo 3D exportado desde API STUDIOS: ${safeName}`,
    `local model = Instance.new("Model")`,
    `model.Name = "${safeName}"`,
    `local rootOrigin = Vector3.new(0, 4, 0)`,
    '',
  ];

  blueprint.parts.forEach((part, idx) => {
    const [r, g, b] = hexToRgbTuple(part.color);
    const sx = Number((part.scale[0] * scaleStuds).toFixed(3));
    const sy = Number((part.scale[1] * scaleStuds).toFixed(3));
    const sz = Number((part.scale[2] * scaleStuds).toFixed(3));
    const px = Number((part.position[0] * scaleStuds).toFixed(3));
    const py = Number((part.position[1] * scaleStuds).toFixed(3));
    const pz = Number((part.position[2] * scaleStuds).toFixed(3));
    const rx = Number(part.rotation[0].toFixed(2));
    const ry = Number(part.rotation[1].toFixed(2));
    const rz = Number(part.rotation[2].toFixed(2));
    const isNeon = Boolean(part.emissive && (part.emissiveIntensity ?? 0) > 0.25);
    const material = isNeon
      ? 'Enum.Material.Neon'
      : part.opacity && part.opacity < 0.9
        ? 'Enum.Material.Glass'
        : part.metalness >= 0.55
          ? 'Enum.Material.Metal'
          : part.roughness <= 0.35
            ? 'Enum.Material.SmoothPlastic'
            : 'Enum.Material.Plastic';
    const transparency =
      typeof part.opacity === 'number' && part.opacity < 0.99
        ? Number((1 - part.opacity).toFixed(2))
        : 0;

    lines.push(`do -- ${escapeLuaString(part.name || `pieza_${idx + 1}`)}`);
    lines.push(`  local p = Instance.new("Part")`);
    lines.push(`  p.Name = "${escapeLuaString(part.name || `pieza_${idx + 1}`)}"`);
    lines.push(`  p.Shape = ${mapShapeToRoblox(part.shape)}`);
    lines.push(`  p.Size = Vector3.new(${sx}, ${sy}, ${sz})`);
    lines.push(
      `  p.CFrame = CFrame.new(rootOrigin + Vector3.new(${px}, ${py}, ${pz})) * CFrame.Angles(math.rad(${rx}), math.rad(${ry}), math.rad(${rz}))`,
    );
    lines.push(`  p.Color = Color3.fromRGB(${r}, ${g}, ${b})`);
    lines.push(`  p.Material = ${material}`);
    if (transparency > 0) lines.push(`  p.Transparency = ${transparency}`);
    lines.push(`  p.Anchored = true`);
    lines.push(`  p.Parent = model`);
    lines.push(`end`);
  });

  lines.push('');
  lines.push(`model.Parent = workspace`);
  lines.push(`print("API STUDIOS: Modelo '${safeName}' creado en Workspace.")`);
  return lines.join('\n');
}
