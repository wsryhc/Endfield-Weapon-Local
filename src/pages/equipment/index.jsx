import React, { useState, useEffect, useMemo } from 'react';
import Taro from '@tarojs/taro';
import { View, Text, Input, Image } from '@tarojs/components';
import './index.scss';

// [修改] 引入本地 JSON 数据源
import equipData from '../../data/equip_data.json';

export default function Equipment() {
    const [allEquip, setAllEquip] = useState([]);
    const [updateTime, setUpdateTime] = useState(''); 
    const [selectedMain, setSelectedMain] = useState([]);
    const [selectedSub, setSelectedSub] = useState([]);
    const [selectedEffect, setSelectedEffect] = useState([]);
    const [selectedRarities, setSelectedRarities] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [result, setResult] = useState([]);
    const [loading, setLoading] = useState(true);

    // --- 辅助函数 ---
    const parseTags = (tags) => {
        if (!tags || tags.length < 2) return { main: null, sub: null, effect: null };
        if (tags.length === 4) return { main: tags[1], sub: tags[2], effect: tags[3] };
        else if (tags.length === 3) return { main: tags[1], sub: null, effect: tags[2] };
        else if (tags.length === 2) return { main: null, sub: null, effect: tags[1] };
        return { main: null, sub: null, effect: null };
    };

    const getName = (str) => {
        if (!str) return '';
        const match = str.match(/^([\u4e00-\u9fa5]+)/);
        return match ? match[1] : str.split('+')[0];
    };

    const getValue = (str) => {
        if (!str) return 0;
        const match = str.match(/(\d+(\.\d+)?)/);
        return match ? parseFloat(match[0]) : 0;
    };

    // --- 0. 读取本地数据 ---
    useEffect(() => {
        Taro.showLoading({ title: '加载数据...' });
        try {
            let items = [];
            let time = '';

            // 兼容旧结构(数组)和新结构(对象)
            if (Array.isArray(equipData)) {
                items = equipData;
            } else if (equipData.items) {
                items = equipData.items;
                time = equipData.updateTime || '';
            }

            setAllEquip(items);
            setUpdateTime(time);
            setResult(items);
        } catch (err) {
            console.error('解析本地数据失败:', err);
            Taro.showToast({ title: '数据加载异常', icon: 'none' });
        } finally {
            Taro.hideLoading();
            setLoading(false);
        }
    }, []);

    // --- 1. 预处理筛选按钮组 ---
    const filterGroups = useMemo(() => {
        if (allEquip.length === 0) return { main: [], sub: [], effect: [] };
        const mainSet = new Set();
        const subSet = new Set();
        const effectSet = new Set();

        allEquip.forEach(item => {
            const { main, sub, effect } = parseTags(item.tags);
            if (main) mainSet.add(getName(main));
            if (sub) subSet.add(getName(sub));
            if (effect) effectSet.add(getName(effect));
        });

        return {
            main: Array.from(mainSet),
            sub: Array.from(subSet),
            effect: Array.from(effectSet)
        };
    }, [allEquip]);

    // --- 2. 核心筛选与排序 ---
    useEffect(() => {
        if (allEquip.length === 0) return;

        let filtered = allEquip.filter(item => {
            if (selectedRarities.length > 0 && !selectedRarities.includes(item.rarity)) return false;
            if (searchTerm && !item.name.includes(searchTerm)) return false;

            const { main, sub, effect } = parseTags(item.tags);
            const mainName = getName(main);
            const subName = getName(sub);
            const effectName = getName(effect);

            if (selectedMain.length > 0 && (!main || !selectedMain.includes(mainName))) return false;
            if (selectedSub.length > 0 && (!sub || !selectedSub.includes(subName))) return false;
            if (selectedEffect.length > 0 && (!effect || !selectedEffect.includes(effectName))) return false;

            return true;
        });

        filtered.sort((a, b) => {
            const tagsA = parseTags(a.tags);
            const tagsB = parseTags(b.tags);
            let valA = 0, valB = 0;

            if (selectedEffect.length > 0 && selectedMain.length === 0 && selectedSub.length === 0) {
                valA = getValue(tagsA.effect); valB = getValue(tagsB.effect);
            }
            else if (selectedSub.length > 0 && selectedMain.length === 0) {
                valA = getValue(tagsA.sub); valB = getValue(tagsB.sub);
            }
            else {
                valA = getValue(tagsA.main); valB = getValue(tagsB.main);
                if (valA === valB) { valA = getValue(tagsA.effect); valB = getValue(tagsB.effect); }
            }
            return valB - valA;
        });

        setResult(filtered);
    }, [selectedMain, selectedSub, selectedEffect, selectedRarities, searchTerm, allEquip]);

    // --- 交互 ---
    const toggleSelect = (list, setList, item) => {
        if (list.includes(item)) setList(list.filter(i => i !== item));
        else setList([...list, item]);
    };
    const toggleRarity = (r) => {
        if (selectedRarities.includes(r)) setSelectedRarities(selectedRarities.filter(i => i !== r));
        else setSelectedRarities([...selectedRarities, r]);
    };
    const clearAll = () => {
        setSelectedMain([]); setSelectedSub([]); setSelectedEffect([]);
        setSelectedRarities([]); setSearchTerm('');
    };

    return (
        <View className='container'>
            <View className='sticky-header'>
                <View className='header-row'>
                    <View>
                        <Text className='header-title'>装备筛选</Text>
                        {updateTime && <Text className='update-time'>数据更新: {updateTime}</Text>}
                    </View>
                    <View className='reset-btn' onClick={clearAll}>重置</View>
                </View>
                <View className='search-box'>
                    <Input className='search-input' value={searchTerm} placeholder='搜索装备名称...' onInput={e => setSearchTerm(e.detail.value)} />
                    {searchTerm && <View className='search-clear' onClick={() => setSearchTerm('')}>×</View>}
                </View>
            </View>

            <View className='content-body'>
                {loading ? (
                    <View className='empty-tip'>正在加载数据...</View>
                ) : (
                    <>
                        {allEquip.length > 0 && (
                            <>
                                <View className='section-title'>星级</View>
                                <View className='rarity-group'>
                                    {[2, 3, 4, 5].map(r => (
                                        <View key={r} className={`rarity-btn r-${r} ${selectedRarities.includes(r) ? 'active' : ''}`} onClick={() => toggleRarity(r)}>
                                            {r} ★
                                        </View>
                                    ))}
                                </View>

                                <View className='section-title'>主词条 (Main)</View>
                                <View className='tags-row'>
                                    {filterGroups.main.map(t => (
                                        <View key={t} className={`tag-btn ${selectedMain.includes(t) ? 'active' : ''}`} onClick={() => toggleSelect(selectedMain, setSelectedMain, t)}>{t}</View>
                                    ))}
                                </View>

                                <View className='section-title'>副词条 (Sub)</View>
                                <View className='tags-row'>
                                    {filterGroups.sub.map(t => (
                                        <View key={t} className={`tag-btn ${selectedSub.includes(t) ? 'active' : ''}`} onClick={() => toggleSelect(selectedSub, setSelectedSub, t)}>{t}</View>
                                    ))}
                                </View>

                                <View className='section-title'>效果 (Effect)</View>
                                <View className='tags-row'>
                                    {filterGroups.effect.map(t => (
                                        <View key={t} className={`tag-btn ${selectedEffect.includes(t) ? 'active' : ''}`} onClick={() => toggleSelect(selectedEffect, setSelectedEffect, t)}>{t}</View>
                                    ))}
                                </View>
                            </>
                        )}

                        <View className='result-header'>匹配结果 ({result.length})</View>
                        <View className='result-list'>
                            {result.map((item, idx) => {
                                const { main, sub, effect } = parseTags(item.tags);
                                return (
                                    <View key={idx} className={`equip-card rank-${item.rarity}`}>
                                        <View className='card-left'>
                                            {item.image ? (
                                                <Image className='equip-img' src={item.image} mode='aspectFit' lazyLoad />
                                            ) : (
                                                <View className='img-placeholder'>无图</View>
                                            )}
                                        </View>
                                        <View className='card-right'>
                                            <View className='card-top'>
                                                <Text className='equip-name'>{item.name}</Text>
                                                <Text className='equip-rarity'>{'★'.repeat(item.rarity)}</Text>
                                            </View>
                                            <View className='stats-grid'>
                                                <View className='stat-row base'>
                                                    <Text className='label'>基础</Text>
                                                    <Text className='val'>{item.tags[0]}</Text>
                                                </View>
                                                {main && <View className='stat-row main'><Text className='label'>主</Text><Text className='val'>{main}</Text></View>}
                                                {sub && <View className='stat-row sub'><Text className='label'>副</Text><Text className='val'>{sub}</Text></View>}
                                                {effect && <View className='stat-row effect'><Text className='label'>效</Text><Text className='val'>{effect}</Text></View>}
                                            </View>
                                        </View>
                                    </View>
                                );
                            })}
                            {result.length === 0 && !loading && <View className='empty-tip'>未找到相关装备</View>}
                        </View>
                    </>
                )}

                <View className='footer-info'>
                    <Text className='footer-text'>开源项目，仅供交流学习</Text>
                </View>
            </View>
        </View>
    );
}