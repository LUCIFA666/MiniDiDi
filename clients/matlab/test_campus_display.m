function test_campus_display(baseUrl)
%TEST_CAMPUS_DISPLAY Run against a disposable server, reset to Jiading.
if nargin < 1, baseUrl = 'http://127.0.0.1:8080'; end
options = weboptions('MediaType','application/json','ContentType','json','Timeout',5);
webwrite([baseUrl '/api/reset'], struct('map','tongji-jiading'), options);
seen = false; problem = '';
t = timer('StartDelay',10,'TimerFcn',@(~,~) inspect());
cleanup = onCleanup(@() delete(t)); %#ok<NASGU>
start(t); run_twin(baseUrl,15);
assert(isempty(problem), '%s', problem);
assert(seen, 'Campus display was not checked');
fprintf('PASS campus background and five fleet vehicles\n');
    function inspect()
        try
            f = findall(groot,'Type','figure','Name','MiniDiDi MATLAB digital twin M01');
            assert(numel(f)==1, 'Expected one twin figure');
            assert(~isempty(findall(f,'Type','image')), 'Campus background missing');
            markers = findall(f,'Type','scatter');
            assert(numel(markers)==1 && numel(markers.XData)==5, 'Expected five fleet vehicles');
            seen = true;
        catch e
            problem = e.message;
        end
    end
end
