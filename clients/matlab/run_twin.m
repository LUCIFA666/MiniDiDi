function run_twin(baseUrl, maxSeconds)
%RUN_TWIN Independent differential-drive MATLAB car, no extra toolbox required.
% run_twin('http://192.168.1.10:8080')
% Server plans and reserves a safe grid segment. This process integrates the
% vehicle model and publishes its actual continuous pose. The server never
% advances M01 without a measured endpoint acknowledgement.
if nargin < 1, baseUrl = 'http://127.0.0.1:8080'; end
if nargin < 2, maxSeconds = inf; end
baseUrl = char(baseUrl);
options = weboptions('MediaType', 'application/json', ...
    'ContentType', 'json', 'Timeout', 5);
fig = figure('Name', 'MiniDiDi MATLAB digital twin M01', 'Color', [0.96 0.98 0.95]);
ax = axes(fig); hold(ax, 'on'); axis(ax, 'equal'); axis(ax,'off');
set(ax, 'Color', [0.12 0.24 0.23], 'YDir', 'reverse');
xlabel(ax, 'Grid X / simulation units'); ylabel(ax, 'Grid Y / simulation units');
title(ax, 'Connecting to the digital world ...');
carPlot = plot(ax, nan, nan, 'o', 'MarkerSize', 10, ...
    'MarkerFaceColor', [0.55 0.38 0.76], 'MarkerEdgeColor', 'w');
headingPlot = plot(ax, nan, nan, '-', 'Color', [0.4 0.25 0.6], 'LineWidth', 2);
trackPlot = animatedline(ax, 'Color', [0.65 0.52 0.76], 'MaximumNumPoints', 3000);
targetPlot = plot(ax, nan, nan, 'x', 'Color', [0.3 0.5 0.3], 'MarkerSize', 9);
fleetPlot = scatter(ax, nan, nan, 85, 'filled', 'MarkerEdgeColor', 'w');
pickupPlot = plot(ax,nan,nan,'d','MarkerSize',11,'MarkerFaceColor','#ff9233','MarkerEdgeColor','k');
fleetLabels = gobjects(0); lastState = tic;
session = ''; seq = 0; pose = [0 0 0]; car = []; mapGroup = []; serverPaused = false;
started = tic; previous = tic;
while isgraphics(fig) && toc(started) < maxSeconds
    loopStarted = tic;
    dt = min(toc(previous), 0.15); previous = tic;
    try
        if isempty(session)
            registration = webwrite([baseUrl '/api/devices/register'], struct('kind', 'matlab'), options);
            session = char(registration.session); car = registration.vehicle; seq = 0;
            pose = [car.position.x car.position.y car.yaw];
            if ~strcmp(char(registration.map.id), 'tongji-jiading') || registration.map.version ~= 3
                error('MiniDiDi:Map', 'Jiading v3 server required.');
            end
            if isgraphics(mapGroup), delete(mapGroup); end
            mapGroup = hggroup('Parent', ax);
            campusImage = imread(fullfile(fileparts(mfilename('fullpath')), 'jiading.png'));
            image(ax, 'XData', [0 registration.map.width-1], ...
                'YData', [0 registration.map.height-1], 'CData', campusImage, 'Parent', mapGroup);
            clearpoints(trackPlot);
            xlim(ax, [-1 registration.map.width]); ylim(ax, [-1 registration.map.height]);
            set(ax, 'YDir', 'reverse');
            uistack(mapGroup, 'bottom');
            serverPaused = false; previous = tic;
        end
        target = [car.waypoint.x car.waypoint.y];
        % Rotate before translation. This keeps the differential-drive body
        % within its reserved corridor when following right-angle grid turns.
        if car.has_command && ~serverPaused
            pose = controller_step(pose, target, dt, 56);
        end
        seq = seq + 1;
        packet = struct('session', session, 'seq', seq, ...
            'command_id', car.command_id, ...
            'pose', struct('x', pose(1), 'y', pose(2), 'yaw', pose(3)));
        response = webwrite([baseUrl '/api/devices/matlab'], packet, options);
        car = response.vehicle; serverPaused = response.paused;
        % Snap only at an acknowledged endpoint, never to an unvisited target.
        if ~car.has_command
            pose(1:2) = [car.position.x car.position.y];
        end
        set(carPlot, 'XData', pose(1), 'YData', pose(2));
        set(headingPlot, 'XData', pose(1)+[0 12*cos(pose(3))], ...
            'YData', pose(2)+[0 12*sin(pose(3))]);
        set(targetPlot, 'XData', car.waypoint.x, 'YData', car.waypoint.y);
        addpoints(trackPlot, pose(1), pose(2));
        if toc(lastState) >= 0.12
            world = webread([baseUrl '/api/state'], options);
            fleet = world.vehicles(~strcmp({world.vehicles.id}, 'M01'));
            xs = arrayfun(@(v) v.position.x, fleet);
            ys = arrayfun(@(v) v.position.y, fleet);
            set(fleetPlot, 'XData', xs, 'YData', ys, 'CData', repmat([0.96 0.72 0.28], numel(xs), 1));
            delete(fleetLabels(isgraphics(fleetLabels)));
            fleetLabels = gobjects(numel(fleet), 1);
            for i = 1:numel(fleet)
                fleetLabels(i) = text(ax, xs(i)+6, ys(i)-7, fleet(i).id, ...
                    'Color', 'w', 'BackgroundColor','#163d43','Margin',1,'FontWeight', 'bold', 'FontSize', 9);
            end
            orders = world.orders;
            if ~isempty(orders)
                active = orders(ismember({orders.status},{'waiting','assigned'}));
                pts = [active.pickup];
            else
                pts = [];
            end
            if isempty(pts)
                set(pickupPlot,'XData',nan,'YData',nan);
            else
                set(pickupPlot,'XData',[pts.x],'YData',[pts.y]);
            end
            lastState = tic;
        end
        title(ax, sprintf('M01 | order #%d | %d deliveries | server T=%d', ...
            car.order, car.completed, response.tick));
        uistack(carPlot, 'top'); uistack(headingPlot, 'top');
    catch exception
        % Reset/network failure automatically re-registers and resumes from
        % the server's last accepted pose; no manual mode switch is needed.
        if strcmp(exception.identifier,'MiniDiDi:Map'), rethrow(exception); end
        session = '';
        if isgraphics(fig), title(ax, ['Reconnecting: ' exception.message], 'Interpreter', 'none'); end
        pause(1);
    end
    drawnow;
    pause(max(0, 0.033-toc(loopStarted)));
end
end
