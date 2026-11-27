-- ESTIMATED conversion tables. These are approximations of commonly published
-- tables, not official ones. The UI labels scaled scores as "estimated".

-- IELTS Listening: 0-40 correct -> band
insert into score_scales (exam_type, skill, raw_min, raw_max, scaled) values
('IELTS','LISTENING',39,40,9.0),('IELTS','LISTENING',37,38,8.5),('IELTS','LISTENING',35,36,8.0),
('IELTS','LISTENING',32,34,7.5),('IELTS','LISTENING',30,31,7.0),('IELTS','LISTENING',26,29,6.5),
('IELTS','LISTENING',23,25,6.0),('IELTS','LISTENING',18,22,5.5),('IELTS','LISTENING',16,17,5.0),
('IELTS','LISTENING',13,15,4.5),('IELTS','LISTENING',10,12,4.0),('IELTS','LISTENING',8,9,3.5),
('IELTS','LISTENING',6,7,3.0),('IELTS','LISTENING',4,5,2.5),('IELTS','LISTENING',2,3,2.0),
('IELTS','LISTENING',1,1,1.0),('IELTS','LISTENING',0,0,0.0);

-- IELTS Academic Reading: 0-40 correct -> band
insert into score_scales (exam_type, skill, raw_min, raw_max, scaled) values
('IELTS','READING',39,40,9.0),('IELTS','READING',37,38,8.5),('IELTS','READING',35,36,8.0),
('IELTS','READING',33,34,7.5),('IELTS','READING',30,32,7.0),('IELTS','READING',27,29,6.5),
('IELTS','READING',23,26,6.0),('IELTS','READING',19,22,5.5),('IELTS','READING',15,18,5.0),
('IELTS','READING',13,14,4.5),('IELTS','READING',10,12,4.0),('IELTS','READING',8,9,3.5),
('IELTS','READING',6,7,3.0),('IELTS','READING',4,5,2.5),('IELTS','READING',2,3,2.0),
('IELTS','READING',1,1,1.0),('IELTS','READING',0,0,0.0);

-- TOEIC: 0-100 correct per part -> 5-495 (rough linear estimate, in steps of 5)
insert into score_scales (exam_type, skill, raw_min, raw_max, scaled)
select 'TOEIC', 'LISTENING', r, r, least(495, greatest(5, round((5 + r * 5) / 5.0) * 5))
from generate_series(0, 100) r;

insert into score_scales (exam_type, skill, raw_min, raw_max, scaled)
select 'TOEIC', 'READING', r, r, least(495, greatest(5, round((r * 5 - 10) / 5.0) * 5))
from generate_series(0, 100) r;
